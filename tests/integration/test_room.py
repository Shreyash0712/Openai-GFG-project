import asyncio
import time
from unittest.mock import AsyncMock

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from service.app import main
from service.app.rooms import Room, pack, unpack
from service.app.vision import decode


@pytest.fixture
def client():
    with TestClient(main.app, base_url=main.ORIGIN, headers={"origin": main.ORIGIN}) as client:
        yield client


def create(client):
    result = client.post(main.base, json={"mode": "live"})
    assert result.status_code == 201
    return result.json(), main.base + "/" + result.json()["room"]


def test_worker_module_has_javascript_mime_even_with_wrong_os_mapping(client, monkeypatch, tmp_path):
    # Exercise the real static mount without requiring a frontend build for pytest.
    assets = next(route.app for route in main.app.routes if getattr(route, "path", "") == "/assets")
    monkeypatch.setattr(assets, "all_directories", [str(tmp_path)])
    monkeypatch.setattr("starlette.responses.guess_type", lambda path: ("application/octet-stream", None))
    (tmp_path / "worker.mjs").write_text("export {};", encoding="utf-8")
    result = client.get("/assets/worker.mjs")
    assert result.status_code == 200
    assert result.headers["content-type"].split(";")[0] == "text/javascript"
    assert result.headers["x-content-type-options"] == "nosniff"
    assert client.get("/assets/missing.mjs").status_code == 404


def connect(client, url, **kwargs):
    return client.websocket_connect(
        main.ORIGIN.replace("http", "ws", 1) + url + "/stream", **kwargs
    )


def hello(ws, secret):
    ws.send_json(dict(type="hello", v=1, token=secret))
    return ws.receive_json()


def test_origin_grants_and_expiry(client):
    assert (
        client.post(main.base, headers={"origin": "https://wrong.example"}, json={}).status_code
        == 403
    )
    data, url = create(client)
    assert "no-store" in client.get("/api/v1/health").headers["cache-control"]
    auth = {"Authorization": "Bearer " + data["host"]}
    assert client.delete(url).status_code == 401
    with pytest.raises(WebSocketDisconnect):
        with connect(client, url, headers={"origin": "https://wrong.example"}):
            pytest.fail("Wrong origin accepted")
    with connect(client, url) as ws, pytest.raises(WebSocketDisconnect):
        hello(ws, "invalid")
    fresh = client.post(url + "/invites", headers=auth).json()["invite"]
    assert client.post(url + "/claim", json={"invite": data["invite"]}).status_code == 401
    room = main.rooms[data["room"]]
    room.invite_until = time.monotonic() - 1
    assert client.post(url + "/claim", json={"invite": fresh}).status_code == 410
    fresh = client.post(url + "/invites", headers=auth).json()["invite"]
    camera = client.post(url + "/claim", json={"invite": fresh}).json()["camera"]
    assert client.post(url + "/claim", json={"invite": fresh}).status_code == 401
    assert client.delete(url, headers={"Authorization": "Bearer " + camera}).status_code == 401
    assert client.delete(url + "/camera", headers=auth).status_code == 204
    with connect(client, url) as ws, pytest.raises(WebSocketDisconnect):
        hello(ws, camera)
    assert client.delete(url, headers=auth).status_code == 204
    assert not main.rooms


def test_capture_barriers(client):
    data, url = create(client)
    secret = client.post(url + "/claim", json={"invite": data["invite"]}).json()["camera"]
    with connect(client, url) as host, connect(client, url) as phone:
        hello(host, data["host"])
        state = hello(phone, secret)
        host.receive_json()
        phone.send_json(dict(type="arm", epoch=state["epoch"], group="x", calibration=None))
        assert phone.receive_json()["type"] == "error"
        sheet = np.full((480, 640), 250, np.uint8)
        points = [[0.1, 0.1], [0.9, 0.1], [0.9, 0.9], [0.1, 0.9]]
        for x, y in points:
            cv2.circle(sheet, (round(x * 640), round(y * 480)), 9, 0, -1)

        def frame(seq, kind="frame"):
            time.sleep(0.21)  # Match the phone cadence and stay below the transport rate limit.
            binding = (
                {}
                if kind == "freeze"
                else {k: state[k] for k in ("group", "baseline", "calibration")}
            )
            return pack(
                dict(type=kind, seq=seq, epoch=state["epoch"], width=640, height=480, **binding),
                cv2.imencode(".jpg", sheet)[1].tobytes(),
            )

        phone.send_bytes(frame(1, "freeze"))
        state = phone.receive_json()
        assert len(state["suggestion"]) == 4
        assert host.receive_json()["sample"] is None
        phone.receive_json()
        command = dict(type="calibrate", epoch=state["epoch"], points=points, aspect=None)
        phone.send_json(dict(**command, sample="stale"))
        assert phone.receive_json()["type"] == "error"
        phone.send_json(dict(**command, sample=state["sample"]))
        assert unpack(phone.receive_bytes())[0]["type"] == "preview"
        state = phone.receive_json()
        host.receive_json()
        phone.send_json(dict(type="confirm", epoch=state["epoch"], sample=state["sample"]))
        state = phone.receive_json()
        host.receive_json()
        arm = dict(type="arm", epoch=state["epoch"], group="one", calibration=state["calibration"], commandId="start")
        host.send_json(arm)
        state = phone.receive_json()
        host.receive_json()
        host.send_json(arm)
        assert host.receive_json()["epoch"] == state["epoch"]
        host.send_json({**arm, "group": "other"})
        assert host.receive_json()["type"] == "error"
        # Lose a corner before the baseline. The first recovered frame must
        # never be interpreted as writing against a missing reference.
        sheet[:90, :100] = 255
        phone.send_bytes(frame(2))
        state = phone.receive_json()
        assert state["state"] == "hold" and state["baseline"] is None
        host.receive_json()
        assert phone.receive_json()["tracking"] is False
        cv2.circle(sheet, (64, 48), 9, 0, -1)
        phone.send_bytes(frame(3))
        assert phone.receive_json()["type"] == "receipt"
        phone.send_bytes(frame(4))
        assert phone.receive_json()["type"] == "receipt"
        phone.send_bytes(frame(5))
        state = phone.receive_json()
        assert host.receive_json()["state"] == "live"
        phone.receive_json()
        cv2.circle(sheet, (320, 240), 4, 0, -1)
        phone.send_bytes(frame(6))
        assert phone.receive_json()["type"] == "receipt"
        phone.send_bytes(frame(7))
        state = phone.receive_json()
        assert state["hasInk"] and host.receive_json()["hasInk"]
        header, png = unpack(host.receive_bytes())
        assert header["group"] == "one" and header["rev"] == 1
        assert cv2.imdecode(np.frombuffer(png, np.uint8), -1)[330, 440, 3] == 255
        assert phone.receive_json()["processingMs"] >= 0
        stale = frame(20)
        sheet[:90, :100] = 255
        sheet[:90, -100:] = 255
        phone.send_bytes(frame(8))
        assert host.receive_json()["state"] == "hold"
        state = phone.receive_json()
        original = state["baseline"]
        assert phone.receive_json()["tracking"] is False
        # A prolonged obstruction must never count as protocol abuse.
        for seq in range(9, 14):
            phone.send_bytes(frame(seq))
            assert phone.receive_json()["tracking"] is False
        cv2.circle(sheet, (64, 48), 9, 0, -1)
        cv2.circle(sheet, (576, 48), 9, 0, -1)
        sheet[225:255, 305:335] = 230
        cv2.line(sheet, (350, 240), (400, 240), 0, 4)
        phone.send_bytes(frame(14))
        assert phone.receive_json()["type"] == "receipt"
        phone.send_bytes(frame(15))
        assert phone.receive_json()["type"] == "receipt"
        phone.send_bytes(frame(16))
        state = phone.receive_json()
        assert state["state"] == "live" and state["baseline"] == original
        assert host.receive_json()["group"] == "one"
        header, png = unpack(host.receive_bytes())
        assert header["rev"] == 2 and header["baseline"] == original
        alpha = cv2.imdecode(np.frombuffer(png, np.uint8), -1)[:, :, 3]
        assert alpha[330, 520] == alpha[330, 440] == 255
        assert len(phone.receive_json()["outline"]) == 4
        # A prolonged gap needs a human identity check before the old mapping is reused.
        main.rooms[data["room"]].lost_at = time.monotonic() - 10
        phone.send_bytes(frame(17))
        state = host.receive_json()
        assert state["state"] == phone.receive_json()["state"] == "verify"
        host.send_json(dict(type="sameSheet", group="one", epoch=state["epoch"]))
        state = host.receive_json()
        assert state["state"] == phone.receive_json()["state"] == "hold"
        host.send_json(dict(type="finish", group="one", epoch=state["epoch"]))
        assert unpack(host.receive_bytes())[0]["rev"] == 2
        state = host.receive_json()
        assert state["state"] == phone.receive_json()["state"] == "finishing"
        host.send_json(dict(type="saved", group="one", epoch=state["epoch"], rev=3))
        assert host.receive_json()["type"] == "error"
        host.send_json(dict(type="saved", group="one", epoch=state["epoch"], rev=2))
        assert host.receive_json()["group"] is None
        phone.receive_json()
        phone.send_bytes(stale)
        assert phone.receive_json()["type"] == "error"


def test_media_limits():
    jpeg = cv2.imencode(".jpg", np.zeros((20, 20), np.uint8))[1].tobytes()
    for payload, width, height in [
        (jpeg, 21, 20),
        (jpeg[:-4], 20, 20),
        (b"bad", 20, 20),
        (jpeg, 2000, 2000),
    ]:
        with pytest.raises(ValueError):
            decode(payload, width, height)
    for payload in [b"bad", pack({}, b"x" * 1048577), pack({"huge": "x" * 2048}, jpeg)]:
        with pytest.raises(ValueError):
            unpack(payload)


@pytest.mark.parametrize("boundary", ["finish", "pause", "revoke"])
def test_boundary_during_processing_drops_old_result(monkeypatch, boundary):
    async def scenario():
        started, release = asyncio.Event(), asyncio.Event()

        async def delayed(*args):
            started.set()
            await release.wait()
            return b"obsolete"

        monkeypatch.setattr(asyncio, "to_thread", delayed)
        room = Room("host")
        phone, host = AsyncMock(), AsyncMock()
        room.sockets.update(camera=phone, host=host)
        room.calibration, room.group, room.baseline = "sheet", "old", "first"
        room.transition("live")
        header = dict(
            type="frame",
            seq=1,
            epoch=room.epoch,
            width=800,
            height=600,
            group="old",
            calibration="sheet",
            baseline="first",
        )
        job = asyncio.create_task(room.frame(phone, pack(header, b"jpeg")))
        await started.wait()
        if boundary == "revoke":
            await main.revoke(room)
        else:
            await room.command("host", host, dict(type=boundary, group="old", epoch=room.epoch))
            if boundary == "finish":
                await room.command(
                    "host", host, dict(type="arm", group="new", calibration="sheet", epoch=room.epoch)
                )
            else:
                assert room.stage == "paused"
                await room.command("camera", phone, dict(type="resume", group="old", epoch=room.epoch))
                assert room.stage == "hold" and room.baseline == "first"
        release.set()
        await job
        host.send_bytes.assert_not_awaited()
        assert room.group == {"finish": "new", "pause": "old", "revoke": "old"}[boundary]
        assert room.rev == 0 and room.capture.tentative is None

    asyncio.run(scenario())


def test_reconnecting_host_gets_latest_snapshot_and_duplicate_host_retries(client):
    data, url = create(client)
    room = main.rooms[data["room"]]
    with connect(client, url) as first:
        hello(first, data["host"])
        with connect(client, url) as duplicate, pytest.raises(WebSocketDisconnect) as closed:
            hello(duplicate, data["host"])
        assert closed.value.code == 1013
        room.group, room.calibration, room.baseline = "answer", "sheet", "ref"
        room.patch = (0, 0, 100, 80)
        room.latest, room.rev = b"latest-mask", 4
        room.transition("live")
    with connect(client, url) as second:
        state = hello(second, data["host"])
        assert state["state"] == "paused" and state["rev"] == 4
        header, image = unpack(second.receive_bytes())
        assert image == b"latest-mask"
        assert header["group"] == "answer" and header["epoch"] == state["epoch"]
        assert (header["width"], header["height"]) == (100, 80)
