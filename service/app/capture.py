"""Immutable interval observations. Only the room can publish a worker result."""

from dataclasses import dataclass, replace
import time

import cv2
import numpy as np

from . import vision


@dataclass(frozen=True)
class Capture:
    sample: np.ndarray | None = None
    reference: np.ndarray | None = None
    tentative: np.ndarray | None = None
    confirmed: np.ndarray | None = None
    observed_at: float = 0
    stable: int = 0

    def interrupted(self):
        return replace(self, sample=None, tentative=None, stable=0)


def obstruction(paper):
    # Broad dark regions can leave thin, ink-like edges after local thresholding.
    # Suppress the entire region and a margin, including where it meets the crop.
    # Estimate nearby paper brightness so a gradual lighting gradient alone
    # does not make half the sheet look covered.
    light = cv2.dilate(paper, np.ones((151, 151), np.uint8))
    dark = cv2.compare(paper, cv2.convertScaleAbs(light, alpha=0.8), cv2.CMP_LT)
    dark[paper < 105] = 255
    broad = cv2.morphologyEx(dark, cv2.MORPH_OPEN, np.ones((25, 25), np.uint8))
    return cv2.dilate(broad, np.ones((31, 31), np.uint8))


def check_landmarks(reference, current, blocked):
    """Veto a drifting warp when several original features visibly disagree."""
    if not reference.any():
        return
    points = cv2.goodFeaturesToTrack(reference, 32, 0.08, 24, mask=cv2.bitwise_not(blocked))
    if points is None or len(points) < 3:
        return
    # Seed only from old writing. Round-trip and appearance checks discard
    # uncertain matches. Blank pages still rely on the markers alone.
    options = dict(winSize=(25, 25), maxLevel=1)
    moved, ok, error = cv2.calcOpticalFlowPyrLK(reference, current, points, None, **options)
    back, valid, _ = cv2.calcOpticalFlowPyrLK(current, reference, moved, None, **options)
    reliable = (ok & valid).astype(bool) & (error < 20) & (np.linalg.norm(back - points, axis=2) < 1)
    shifts = (moved - points)[reliable]
    if len(shifts) < 3:
        return
    offset = np.median(shifts, axis=0)
    agreeing = np.linalg.norm(shifts - offset, axis=1) < 2
    if agreeing.sum() >= 3 and np.linalg.norm(offset) > 3:
        raise vision.IdentityUncertain("Earlier writing moved. Restore the sheet or realign it.")


def observe(paper, capture, *, now=None):
    now = time.monotonic() if now is None else now
    if not 0 <= now - capture.observed_at <= 1:
        capture = capture.interrupted()
    blocked = obstruction(paper)
    current = vision.ink(paper)
    if capture.reference is None:
        if blocked.any():
            raise vision.TrackingLost("Clear hands and strong shadows from the writing area.")
        previous = capture.sample
        if previous is None or (
            cv2.countNonZero(vision.subtract(current, previous))
            + cv2.countNonZero(vision.subtract(previous, current)) > 12
        ):
            return Capture(sample=current, observed_at=now, stable=1), None
        reference = cv2.bitwise_or(previous, current)
        if capture.stable < 2:
            return Capture(sample=reference, observed_at=now, stable=2), None
        return Capture(reference=reference, confirmed=np.zeros_like(current), observed_at=now), None

    current[blocked != 0] = 0
    check_landmarks(capture.reference, current, blocked)
    added = vision.subtract(current, capture.reference)
    # Reject isolated, long, thick, straight silhouettes such as a pen barrel.
    # Keep thin fraction bars and short minus signs. A motionless object and
    # a drawn shape can look identical, so keep this heuristic narrow.
    contours, _ = cv2.findContours(added, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    for contour in contours:
        width, length = sorted(cv2.minAreaRect(contour)[1])
        if (8 <= width and length >= 180 and length >= 12 * width
                and cv2.contourArea(contour) > 0.76 * width * length):
            cv2.drawContours(added, [contour], -1, 0, cv2.FILLED)
    result = replace(capture, tentative=added, observed_at=now)
    if capture.tentative is None:
        return result, None
    supported = cv2.bitwise_and(added, capture.tentative)
    merged = cv2.bitwise_or(capture.confirmed, supported)
    if np.array_equal(merged, capture.confirmed):
        return result, None
    return replace(result, confirmed=merged), vision.png(merged)
