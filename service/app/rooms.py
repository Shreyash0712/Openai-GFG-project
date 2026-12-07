"""One transient teaching interval. Only the coordinator commits worker results."""

import asyncio
import hashlib
import json
import secrets
import time
from contextlib import suppress

import cv2
from fastapi import WebSocketDisconnect

from . import vision


def token():
    return secrets.token_urlsafe(32)


def digest(value):
    return hashlib.sha256(value.encode()).digest()


def matches(value, stored):
    return (
        isinstance(value, str)
        and stored is not None
        and secrets.compare_digest(digest(value), stored)
    )


def pack(header, data):
    raw = json.dumps(header).encode()
    return len(raw).to_bytes(4, "big") + raw + data


def unpack(data):
    length = int.from_bytes(data[:4], "big")
    if not 0 < length <= 2048 or len(data) <= 4 + length or len(data) - 4 - length > 1048576:
        raise ValueError("Invalid frame size.")
    header = json.loads(data[4 : 4 + length])
    if not isinstance(header, dict):
        raise ValueError("Invalid header.")
    return header, data[4 + length :]


async def close(socket):
    if socket:
        with suppress(RuntimeError, WebSocketDisconnect, OSError, TimeoutError):
            await asyncio.wait_for(socket.close(1000), 2)


def process(data, header, plane, reference):
    gray = vision.decode(data, header["width"], header["height"])
    if header["type"] == "freeze":
        return gray, vision.propose(gray)
    tracked = vision.track(gray, plane)
    current = vision.ink(vision.warp(gray, tracked))
    if reference is None:
        return tracked, current, False
    mask = vision.subtract(current, reference)
    return tracked, vision.png(mask), bool(mask.any())


class Room:
    def __init__(self, host):
        self.id = secrets.token_hex(12)
        self.host = digest(host)
        self.camera = self.invite = None
        self.sockets = {}
        self.created = self.active = time.monotonic()
        self.epoch = 0
        self.seq = -1
        self.reset()

    def remaining(self):
        return min(self.created + 7200, self.active + 900) - time.monotonic()

    def issue(self):
        secret = token()
        self.invite = digest(secret)
        self.invite_until = time.monotonic() + 120
        return dict(invite=secret, inviteTtlSec=120)

    def transition(self, stage, reason=""):
        self.epoch += 1
        self.stage = stage
        self.reason = reason
        self.active = time.monotonic()

    def reset(self):
        self.sample = self.gray = self.plane = self.calibration = None
        self.suggestion = []
        self.finish()

    def finish(self):
        self.group = self.baseline = self.reference = None
        self.last_mask = None
        self.has_ink = False
        self.recovering = False
        self.rev = 0
        self.transition("aligned" if self.calibration else "preview")

    def state(self, role):
        return dict(
            type="state",
            state=self.stage,
            epoch=self.epoch,
            paired=self.camera is not None,
            connected="camera" in self.sockets,
            group=self.group,
            calibration=self.calibration,
            baseline=self.baseline,
            reason=self.reason,
            size=self.plane.size if self.plane else None,
            sample=self.sample if role == "camera" else None,
            suggestion=self.suggestion if role == "camera" and self.stage == "frozen" else [],
            hasInk=self.has_ink,
        )

    async def broadcast(self):
        for role, socket in list(self.sockets.items()):
            await asyncio.wait_for(socket.send_json(self.state(role)), 4)

    def current(self, role, socket, epoch):
        return self.sockets.get(role) is socket and self.epoch == epoch and self.remaining() > 0

    async def command(self, role, socket, msg):
        kind = msg.get("type")
        epoch = msg.get("epoch")
        if not self.current(role, socket, epoch):
            raise ValueError("State changed. Try again.")
        fields = {
            "calibrate": {"sample", "points", "aspect"},
            "confirm": {"sample"},
            "retake": set(),
            "arm": {"group", "calibration"},
            "finish": {"group"},
        }
        if (
            not isinstance(kind, str)
            or kind not in fields
            or msg.keys() != fields[kind] | {"type", "epoch"}
        ):
            raise ValueError("Unknown command.")
        if role == "host" and kind == "arm" and self.stage == "aligned":
            group = msg["group"]
            if (
                not isinstance(group, str)
                or not 1 <= len(group) <= 64
                or msg["calibration"] != self.calibration
            ):
                raise ValueError("Invalid binding.")
            self.group = group
            self.transition("reference")
        elif role == "host" and kind == "finish" and self.group and msg["group"] == self.group:
            self.finish()
        elif role == "camera" and kind == "retake" and not self.group:
            self.reset()
        elif role == "camera" and kind in ("calibrate", "confirm"):
            if not self.sample or self.sample != msg["sample"]:
                raise ValueError("Sample expired. Retake the photo.")
            if kind == "calibrate" and self.stage in ("frozen", "review"):
                taps, aspect = msg["points"], msg["aspect"]
                if (
                    not isinstance(taps, list)
                    or len(taps) != 4
                    or any(
                        not isinstance(p, list)
                        or len(p) != 2
                        or any(type(v) not in (int, float) for v in p)
                        for p in taps
                    )
                    or (aspect is not None and type(aspect) not in (int, float))
                ):
                    raise ValueError("Check points and ratio.")
                try:
                    plane = vision.calibrate(self.gray, taps, aspect)
                except ValueError as error:
                    # A missed tap is a correction, not an invalid protocol message.
                    await socket.send_json(dict(type="error", reason=str(error)))
                    return
                preview = vision.warp(self.gray, plane)
                self.plane = plane
                self.transition("review")
                await socket.send_bytes(
                    pack(dict(type="preview"), cv2.imencode(".jpg", preview)[1].tobytes())
                )
            elif kind == "confirm" and self.stage == "review":
                self.gray = self.sample = None
                self.suggestion = []
                self.calibration = token()
                self.transition("aligned")
            else:
                raise ValueError("Retake the photo.")
        else:
            raise ValueError("Command unavailable for this device or stage.")
        await self.broadcast()

    async def frame(self, socket, data):
        header, jpeg = unpack(data)
        epoch = header.get("epoch")
        if not self.current("camera", socket, epoch):
            raise ValueError("Stale frame.")
        binding = dict(group=self.group, calibration=self.calibration, baseline=self.baseline)
        expected = {"type", "seq", "epoch", "width", "height"}
        if self.stage in ("reference", "live", "hold"):
            expected.update(binding)
            if any(header.get(k) != v for k, v in binding.items()):
                raise ValueError("Stale binding.")
            kind = "frame"
        elif self.stage == "preview":
            kind = "freeze"
        else:
            raise ValueError("Capture stopped.")
        if (
            header.keys() != expected
            or header["type"] != kind
            or any(type(header[k]) is not int for k in ("seq", "epoch", "width", "height"))
            or header["seq"] <= self.seq
        ):
            raise ValueError("Invalid frame or sequence.")
        self.seq = header["seq"]
        started = time.monotonic()
        try:
            result = await asyncio.to_thread(process, jpeg, header, self.plane, self.reference)
        except vision.TrackingLost as error:
            if not self.current("camera", socket, epoch):
                return
            self.recovering = False
            if self.stage != "hold" or self.reason != str(error):
                self.transition("hold", str(error))
                await self.broadcast()
            await socket.send_json(dict(type="receipt", seq=self.seq, tracking=False))
            return
        if not self.current("camera", socket, epoch):
            return
        self.active = time.monotonic()
        if kind == "freeze":
            self.gray, self.suggestion = result
            self.sample = token()
            self.transition("frozen")
            await self.broadcast()
        else:
            self.plane, image, has_ink = result
            # Require a second good observation after a loss. Keep the binding and
            # original reference so writing added during the gap can still appear.
            if self.stage == "hold" and not self.recovering:
                self.recovering = True
            elif self.reference is None:
                self.reference = image
                self.baseline = token()
                self.transition("live")
                await self.broadcast()
            else:
                resumed = self.stage == "hold"
                if resumed:
                    self.transition("live")
                changed = has_ink != self.has_ink
                self.has_ink = has_ink
                output_epoch = self.epoch
                if resumed or changed:
                    await self.broadcast()
                if not self.current("camera", socket, output_epoch):
                    return
                if image != self.last_mask:
                    self.rev += 1
                    self.last_mask = image
                    width, height = self.plane.size
                    packet = pack(
                        dict(
                            type="mask",
                            epoch=self.epoch,
                            rev=self.rev,
                            width=width,
                            height=height,
                            **binding,
                        ),
                        image,
                    )
                    await asyncio.wait_for(self.sockets["host"].send_bytes(packet), 4)
        await socket.send_json(
            dict(
                type="receipt",
                seq=self.seq,
                outline=vision.writable_outline(self.plane) if self.stage == "live" else None,
                processingMs=round(1000 * (time.monotonic() - started), 1),
            )
        )
