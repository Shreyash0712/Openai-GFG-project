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
from .capture import Capture, observe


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


def process(data, header, plane, capture, patch, allow_partial):
    gray = vision.decode(data, header["width"], header["height"])
    if header["type"] == "freeze":
        return gray, vision.propose(gray)
    tracked = vision.track(gray, plane, allow_partial=allow_partial)
    paper = vision.warp(gray, tracked)
    if patch:
        x, y, w, h = patch
        paper = paper[y:y+h, x:x+w]
    updated, image = observe(paper, capture)
    return tracked, updated, image


class Room:
    def __init__(self, host):
        self.id = secrets.token_hex(12)
        self.host = digest(host)
        self.camera = self.invite = None
        self.sockets = {}
        self.created = self.active = time.monotonic()
        self.epoch = 0
        self.seq = -1
        self.commands = {}
        self.used_groups = set()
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
        self.group = self.baseline = self.patch = None
        self.capture = Capture()
        self.has_ink = False
        self.recovering = 0
        self.lost_at = None
        self.rev = self.saved_rev = 0
        self.latest = None
        if getattr(self, "stage", None) in ("detached", "finishing") and not self.camera:
            self.plane = self.calibration = None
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
            rev=self.rev, savedRev=self.saved_rev,
            partial=bool(self.stage == "live" and self.plane and self.plane.partial),
        )

    async def broadcast(self):
        for role, socket in list(self.sockets.items()):
            await asyncio.wait_for(socket.send_json(self.state(role)), 4)

    def current(self, role, socket, epoch):
        return self.sockets.get(role) is socket and self.epoch == epoch and self.remaining() > 0

    async def snapshot(self, socket):
        if self.latest is None:
            return
        width, height = self.patch[2:] if self.patch else self.plane.size
        header = dict(type="mask", epoch=self.epoch, group=self.group,
                      calibration=self.calibration, baseline=self.baseline,
                      rev=self.rev, width=width, height=height)
        await asyncio.wait_for(socket.send_bytes(pack(header, self.latest)), 4)

    def suspend(self, reason):
        if self.group and self.stage not in ("finishing", "verify", "detached"):
            self.capture = self.capture.interrupted()
            self.recovering = 0
            self.transition("paused", reason)

    async def command(self, role, socket, msg):
        kind = msg.get("type")
        epoch = msg.get("epoch")
        if self.sockets.get(role) is not socket or self.remaining() <= 0:
            raise ValueError("Connection expired.")
        command_id = msg.get("commandId")
        if command_id is not None:
            if not isinstance(command_id, str) or not 1 <= len(command_id) <= 64:
                raise ValueError("Invalid command identifier.")
            msg = {k: v for k, v in msg.items() if k != "commandId"}
            previous = self.commands.get((role, command_id))
            if previous is not None:
                if previous != msg or self.sockets.get(role) is not socket:
                    raise ValueError("Conflicting command.")
                await socket.send_json(self.state(role))
                return
        if role == "host" and kind == "saved" and self.sockets.get(role) is socket:
            # A durable acknowledgement may cross a pause or finish epoch.
            if (msg.keys() != {"type", "epoch", "group", "rev"} or not self.group
                    or msg["group"] != self.group or type(msg["rev"]) is not int
                    or not 0 <= msg["rev"] <= self.rev):
                raise ValueError("Invalid saved revision.")
            self.saved_rev = max(self.saved_rev, msg["rev"])
            if self.stage == "finishing" and self.saved_rev == self.rev:
                self.finish()
                await self.broadcast()
            return
        if not self.current(role, socket, epoch):
            raise ValueError("State changed. Try again.")
        fields = {
            "calibrate": {"sample", "points", "aspect"},
            "confirm": {"sample"},
            "retake": set(),
            "arm": {"group", "calibration"} | ({"patch"} if "patch" in msg else set()),
            "sameSheet": {"group"},
            "pause": {"group"},
            "resume": {"group"},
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
                or group in self.used_groups
                or msg["calibration"] != self.calibration
            ):
                raise ValueError("Invalid binding.")
            patch = msg.get("patch")
            if patch is not None:
                if (not isinstance(patch, list) or len(patch) != 4
                        or any(type(v) is not int for v in patch)):
                    raise ValueError("Invalid paper area.")
                x, y, w, h = patch
                if (min(x, y) < 0 or min(w, h) < 40 or x + w > self.plane.size[0]
                        or y + h > self.plane.size[1]):
                    raise ValueError("Keep the writing area inside the paper.")
                self.patch = tuple(patch)
            self.used_groups.add(group)
            self.group = group
            self.transition("reference")
        elif kind == "sameSheet" and self.stage == "verify" and msg["group"] == self.group:
            self.lost_at = None
            self.transition("hold", "Show all four dots and keep the sheet steady.")
        elif kind == "resume" and "host" not in self.sockets:
            raise ValueError("Reconnect the laptop first.")
        elif kind in ("pause", "resume") and self.group and msg["group"] == self.group:
            if kind == "pause" and self.stage in ("reference", "live", "hold"):
                self.capture = self.capture.interrupted()
                self.recovering = 0
                self.transition("paused")
            elif kind == "resume" and self.stage == "paused":
                if self.baseline:
                    self.transition("hold", "Show all four dots on the same sheet to resume.")
                else:
                    self.transition("reference")
            else:
                raise ValueError("Capture state changed.")
        elif role == "host" and kind == "finish" and self.group and msg["group"] == self.group:
            if self.saved_rev < self.rev:
                self.transition("finishing", "Waiting for the laptop to save the final ink.")
                await self.snapshot(socket)
            else:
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
        if command_id:
            self.commands[role, command_id] = msg
            if len(self.commands) > 128:
                self.commands.pop(next(iter(self.commands)))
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
        if self.baseline and self.lost_at and time.monotonic() - self.lost_at > 8:
            self.capture = self.capture.interrupted()
            self.recovering = 0
            self.transition("verify", "Check the sheet and its orientation. If either changed, finish and realign.")
            await self.broadcast()
            return
        started = time.monotonic()
        try:
            result = await asyncio.to_thread(
                process, jpeg, header, self.plane, self.capture, self.patch, self.stage == "live"
            )
        except vision.TrackingLost as error:
            if not self.current("camera", socket, epoch):
                return
            self.recovering = 0
            self.capture = self.capture.interrupted()
            self.lost_at = self.lost_at or time.monotonic()
            ambiguous = isinstance(error, vision.IdentityUncertain) or time.monotonic() - self.lost_at > 8
            if self.baseline and ambiguous:
                self.transition("verify", "Check the sheet and its orientation. If either changed, finish and realign.")
                await self.broadcast()
            elif self.stage != "hold" or self.reason != str(error):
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
            was_partial = self.plane.partial
            self.plane, self.capture, image = result
            if self.stage == "hold":
                self.recovering += 1
            if self.stage == "hold" and self.baseline and self.recovering < 3:
                # Only the last two locked observations may support new ink.
                if self.recovering == 1:
                    self.capture = self.capture.interrupted()
            elif self.baseline is None and self.capture.reference is not None:
                self.lost_at = None
                self.baseline = token()
                self.transition("live")
                await self.broadcast()
            elif self.baseline is not None:
                resumed = self.stage == "hold"
                if resumed:
                    self.lost_at = None
                    self.transition("live")
                changed = image is not None and not self.has_ink
                self.has_ink = self.has_ink or image is not None
                output_epoch = self.epoch
                if image is not None:
                    self.rev += 1
                    self.latest = image
                if resumed or changed or was_partial != self.plane.partial:
                    await self.broadcast()
                if not self.current("camera", socket, output_epoch):
                    return
                if image is not None and "host" in self.sockets:
                    await self.snapshot(self.sockets["host"])
        await socket.send_json(
            dict(
                type="receipt",
                seq=self.seq,
                outline=vision.writable_outline(self.plane, self.patch) if self.stage == "live" else None,
                processingMs=round(1000 * (time.monotonic() - started), 1),
            )
        )
