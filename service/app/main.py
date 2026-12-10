import asyncio
import json
import os
import time
from collections import deque
from contextlib import asynccontextmanager, suppress
from pathlib import Path
from urllib.parse import urlsplit

import uvicorn
from fastapi import FastAPI, HTTPException, Request, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles

from .rooms import Room, close, digest, matches, token

DIST = Path(__file__).resolve().parents[2] / "web/dist"
ORIGIN = os.getenv("PUBLIC_ORIGIN", "http://127.0.0.1:8000")
address = urlsplit(ORIGIN)
if (
    not address.hostname
    or ORIGIN != f"{address.scheme}://{address.netloc}"
    or address.username
    or (
        address.scheme != "https"
        and not (address.scheme == "http" and address.hostname in ("127.0.0.1", "localhost"))
    )
):
    raise RuntimeError("Use one exact HTTPS origin or HTTP loopback.")

rooms = {}
attempts = {}


async def end(room):
    rooms.pop(room.id, None)
    sockets = list(room.sockets.values())
    room.sockets.clear()
    room.host = room.camera = room.invite = None
    room.reset()
    await asyncio.gather(*(close(s) for s in sockets))


async def revoke(room):
    socket = room.sockets.pop("camera", None)
    room.camera = room.invite = None
    room.seq = -1
    if room.group:
        room.capture = room.capture.interrupted()
        room.transition("detached", "Phone disconnected. Finish the interrupted answer and pair again.")
    else:
        room.reset()
    await close(socket)
    await room.broadcast()


async def expire():
    while True:
        await asyncio.sleep(1)
        for room in list(rooms.values()):
            if room.remaining() <= 0:
                await end(room)


@asynccontextmanager
async def lifespan(app):
    task = asyncio.create_task(expire())
    try:
        yield
    finally:
        task.cancel()
        with suppress(asyncio.CancelledError):
            await task
        for room in list(rooms.values()):
            await end(room)
        attempts.clear()


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
base = "/api/v1/rooms"


def allowed(request):
    return (
        request.headers.get("origin") == ORIGIN
        and request.headers.get("host") == address.netloc
        and request.url.scheme
        in (("https", "wss") if address.scheme == "https" else ("http", "ws"))
    )


@app.middleware("http")
async def protect(request, call_next):
    if request.method not in ("GET", "HEAD") and not allowed(request):
        response = JSONResponse(
            {"error": "origin", "detail": f"Open PaperPilot at {ORIGIN} and pair there."}, 403
        )
    else:
        response = await call_next(request)
    # Chrome requires a JavaScript MIME type for the bundled PDF module worker.
    # Windows registry mappings vary across laptops and hosted runners.
    if (
        response.status_code == 200
        and request.url.path.startswith("/assets/")
        and request.url.path.endswith(".mjs")
    ):
        response.headers["Content-Type"] = "text/javascript"
    response.headers.update(
        {
            "Cache-Control": "no-store",
            "Referrer-Policy": "no-referrer",
            "Permissions-Policy": "camera=(self), microphone=()",
            "X-Content-Type-Options": "nosniff",
            "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
            "img-src 'self' data: blob:; font-src 'self' blob: data:; worker-src 'self' blob:; "
            f"connect-src 'self' {ORIGIN.replace('http', 'ws', 1)}; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
        }
    )
    return response


def limit(request, operation, maximum):
    now = time.monotonic()
    for key in list(attempts):
        if attempts[key][-1] <= now - 60:
            del attempts[key]
    times = attempts.setdefault((request.client.host, operation), deque())
    while times and times[0] <= now - 60:
        times.popleft()
    if len(times) >= maximum:
        raise HTTPException(429, "Try again in one minute.", headers={"Retry-After": "60"})
    times.append(now)


async def body(request):
    raw = bytearray()
    async for chunk in request.stream():
        if len(raw) + len(chunk) > 8192:
            raise HTTPException(413)
        raw.extend(chunk)
    try:
        return json.loads(raw)
    except (ValueError, RecursionError):
        raise HTTPException(400) from None


def find(room_id):
    room = rooms.get(room_id)
    if not room or room.remaining() <= 0:
        raise HTTPException(401, "Room unavailable.")
    return room


def host(request, room_id):
    room = find(room_id)
    auth = request.headers.get("authorization", "")
    if not auth.startswith("Bearer ") or not matches(auth[7:], room.host):
        raise HTTPException(401, "Host access required.")
    return room


@app.get("/api/v1/health")
async def health():
    return dict(status="ready", protocol=1)


@app.post(base, status_code=201)
async def create(request: Request):
    limit(request, "create", 10)
    if await body(request) != {"mode": "live"}:
        raise HTTPException(400)
    if rooms:
        raise HTTPException(503, "A room is already open. End it or wait for expiry.")
    secret = token()
    room = Room(secret)
    rooms[room.id] = room
    return dict(room=room.id, host=secret, epoch=room.epoch, **room.issue())


@app.post(base + "/{room_id}/claim")
async def claim(room_id: str, request: Request):
    limit(request, "claim", 20)
    data = await body(request)
    room = find(room_id)
    if (
        not isinstance(data, dict)
        or set(data) != {"invite"}
        or not matches(data["invite"], room.invite)
    ):
        raise HTTPException(401, "Request a fresh invitation.")
    if time.monotonic() >= room.invite_until:
        raise HTTPException(410, "Invitation expired. Request a new one.")
    secret = token()
    room.invite = None
    room.camera = digest(secret)
    room.active = time.monotonic()
    await room.broadcast()
    return dict(camera=secret, room=room.id, epoch=room.epoch)


@app.post(base + "/{room_id}/invites", status_code=201)
async def renew(room_id: str, request: Request):
    room = host(request, room_id)
    if room.group:
        raise HTTPException(409, "Finish the interrupted answer first.")
    if room.camera:
        raise HTTPException(409, "Disconnect the paired phone first.")
    room.active = time.monotonic()
    return room.issue()


@app.delete(base + "/{room_id}/camera")
async def disconnect(room_id: str, request: Request):
    await revoke(host(request, room_id))
    return Response(status_code=204)


@app.delete(base + "/{room_id}")
async def delete(room_id: str, request: Request):
    await end(host(request, room_id))
    return Response(status_code=204)


def control(raw):
    if not raw or len(raw.encode()) > 8192:
        raise ValueError("Invalid control size.")
    try:
        data = json.loads(raw)
    except (ValueError, RecursionError):
        raise ValueError("Invalid control.") from None
    if not isinstance(data, dict):
        raise ValueError("Invalid control.")
    return data


@app.websocket(base + "/{room_id}/stream")
async def stream(socket: WebSocket, room_id: str):
    if not allowed(socket):
        await socket.close(1008)
        return
    await socket.accept()
    role = room = None
    try:
        first = await asyncio.wait_for(socket.receive(), 5)
        hello = control(first.get("text"))
        room = rooms.get(room_id)
        if (
            room
            and room.remaining() > 0
            and hello.keys() == {"type", "v", "token"}
            and hello["type"] == "hello"
            and hello["v"] == 1
        ):
            role = next(
                (r for r in ("host", "camera") if matches(hello["token"], getattr(room, r))), None
            )
        # A reload can authenticate before the old host socket finishes closing.
        # Ask the new tab to retry without evicting the current writer.
        if role == "host" and role in room.sockets:
            await socket.close(1013)
            return
        if not role or role in room.sockets or (role == "camera" and "host" not in room.sockets):
            await socket.close(1008)
            return
        room.sockets[role] = socket
        await room.broadcast()
        if role == "host":
            await room.snapshot(socket)
        arrivals = deque()
        strikes = 0
        while True:
            message = await socket.receive()
            if message["type"] == "websocket.disconnect" or room.sockets.get(role) is not socket:
                break
            now = time.monotonic()
            while arrivals and arrivals[0] <= now - 1:
                arrivals.popleft()
            arrivals.append(now)
            try:
                if len(arrivals) > 10:
                    raise ValueError("Slow down capture.")
                if message.get("bytes") is not None:
                    if role != "camera":
                        raise ValueError("Camera access required.")
                    await room.frame(socket, message["bytes"])
                else:
                    await room.command(role, socket, control(message.get("text")))
                strikes = 0
            except (ValueError, RecursionError) as error:
                strikes += 1
                if strikes >= 5:
                    await socket.close(1008)
                    break
                await socket.send_json(
                    dict(
                        type="error",
                        reason=str(error) if type(error) is ValueError else "Invalid data.",
                    )
                )
    except (ValueError, RecursionError, RuntimeError, TimeoutError, WebSocketDisconnect, OSError):
        await close(socket)
    finally:
        if room and room.sockets.get(role) is socket:
            if role == "host":
                room.sockets.pop("host", None)
                room.suspend("Laptop disconnected. Reconnect to resume.")
                await room.broadcast()
            else:
                await revoke(room)


@app.get("/")
@app.get("/join")
async def index():
    return FileResponse(DIST / "index.html")


app.mount("/assets", StaticFiles(directory=DIST / "assets", check_dir=False))

if __name__ == "__main__":
    cert, key = os.getenv("TLS_CERT"), os.getenv("TLS_KEY")
    secure = address.scheme == "https"
    if secure != bool(cert and key) or bool(cert) != bool(key):
        raise SystemExit("Set TLS_CERT and TLS_KEY together for HTTPS.")
    bind = "127.0.0.1" if address.hostname in ("localhost", "127.0.0.1") else "0.0.0.0"
    print(f"Open {ORIGIN}", flush=True)
    uvicorn.run(
        app,
        host=bind,
        port=address.port or (443 if secure else 80),
        ssl_certfile=cert,
        ssl_keyfile=key,
        access_log=False,
        proxy_headers=False,
        ws="websockets-sansio",
        ws_max_size=1048580 + 2048,
        ws_max_queue=1,
        ws_per_message_deflate=False,
    )
