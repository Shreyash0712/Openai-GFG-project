"""Find paper markers, follow their motion and compare ink in stable page coordinates."""

from dataclasses import dataclass, replace
from io import BytesIO
import time

import cv2
import numpy as np
from PIL import Image


def decode(data, width, height):
    if not (0 < max(width, height) <= 2048 and 0 < width * height <= 3_000_000):
        raise ValueError("Reduce the camera resolution.")
    if len(data) > 1048576 or not data.endswith(b"\xff\xd9"):
        raise ValueError("Invalid JPEG.")
    try:
        with Image.open(BytesIO(data), formats=["JPEG"]) as image:
            if image.size != (width, height):
                raise ValueError("Frame dimensions changed.")
            return np.asarray(image.convert("L"))
    except (OSError, Image.DecompressionBombError, SyntaxError) as exc:
        raise ValueError("Unreadable JPEG.") from exc


@dataclass(frozen=True)
class Plane:
    shape: tuple
    centers: np.ndarray
    sizes: np.ndarray
    height: int
    verified: np.ndarray | None = None
    verified_at: float = 0
    partial: bool = False

    @property
    def size(self):
        return (880, self.height - 2 * round(0.06 * self.height))


def validate(points, shape):
    height, width = shape
    if points.shape != (4, 2) or not np.isfinite(points).all():
        raise ValueError("Select four dots.")
    if (points < 0).any() or (points >= [width, height]).any():
        raise ValueError("Tap inside the image.")
    edges = np.roll(points, -1, axis=0) - points
    lengths = np.linalg.norm(edges, axis=1)
    turns = edges[:, 0] * np.roll(edges[:, 1], -1) - edges[:, 1] * np.roll(edges[:, 0], -1)
    if lengths.min() < 0.18 * min(shape) or turns.min() < 0.06 * width * height:
        raise ValueError("Use a larger rectangle. Tap clockwise from the writer’s top left.")
    return lengths


class TrackingLost(ValueError):
    """A recoverable observation failure. Keep the last good transform and reference."""


class IdentityUncertain(TrackingLost):
    """Ask the writer before reusing a reference across ambiguous movement."""


def markers(gray):
    # A ring and a filled dot have similar outer shapes even when ink coverage differs.
    short = min(gray.shape)
    block = max(31, round(short * 0.09) | 1)
    dark = cv2.adaptiveThreshold(
        gray, 255, cv2.ADAPTIVE_THRESH_MEAN_C, cv2.THRESH_BINARY_INV, block, 30
    )
    dark = cv2.morphologyEx(dark, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    # Keep dots enclosed by a page border, skipping the inner holes of rings.
    contours, hierarchy = cv2.findContours(dark, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    found = []
    for index, contour in enumerate(contours):
        if hierarchy[0, index, 3] != -1:
            continue
        x, y, w, h = cv2.boundingRect(contour)
        if min(w, h) < max(4, short * 0.006) or max(w, h) > short * 0.095:
            continue
        if (
            not 0.46 < w / h < 2.15
            or x == 0
            or y == 0
            or x + w >= gray.shape[1]
            or y + h >= gray.shape[0]
        ):
            continue
        hull = cv2.convexHull(contour)
        area = cv2.contourArea(hull)
        perimeter = cv2.arcLength(hull, True)
        if area < 0.48 * w * h or 4 * np.pi * area < 0.62 * perimeter**2:
            continue
        moments = cv2.moments(hull)
        center = np.array([moments["m10"], moments["m01"]]) / area
        found.append((center, area))
    return found


def propose(gray):
    """Suggest widely separated outer markers. The writer can correct any corner."""
    candidates = markers(gray)
    if len(candidates) < 4:
        return []
    largest = max(area for _, area in candidates)
    centers = np.float32([center for center, area in candidates if area >= largest * 0.18])
    directions = np.float32([[-1, -1], [1, -1], [1, 1], [-1, 1]])
    corners = centers[np.argmax(directions @ centers.T, axis=1)]
    try:
        validate(corners, gray.shape)
    except ValueError:
        return []
    return (corners / gray.shape[::-1]).tolist()


def locate(gray, points, expected=None):
    candidates = markers(gray)
    short = min(gray.shape)
    radius = short * (0.32 if expected is not None else 0.09)
    centers, sizes = [], []
    for index, point in enumerate(points):
        nearby = []
        for center, area in candidates:
            if expected is not None and not 0.35 < area / expected[index] < 2.8:
                continue
            distance = np.linalg.norm(center - point)
            if distance < radius:
                nearby.append((distance, center, area))
        nearby.sort(key=lambda item: item[0])
        if not nearby or (len(nearby) > 1 and nearby[1][0] - nearby[0][0] < short * 0.01):
            if expected is None:
                raise ValueError(f"Tap closer to dot {index + 1}, or darken its outline.")
            centers.append([np.nan, np.nan])
            sizes.append(expected[index])
            continue
        _, center, area = nearby[0]
        centers.append(center)
        sizes.append(area)
    result = np.float32(centers)
    return result, np.array(sizes)


def calibrate(gray, taps, aspect=None):
    points = np.float32(np.asarray(taps) * gray.shape[::-1])
    validate(points, gray.shape)
    centers, sizes = locate(gray, points)
    a, b, c, d = validate(centers, gray.shape)
    ratio = (a + c) / (b + d) if aspect is None else aspect
    if not np.isfinite(ratio) or not 0.5 <= ratio <= 2:
        raise ValueError("Use a width-to-height ratio between 0.5 and 2.")
    return Plane(gray.shape, centers, sizes, round(1000 / ratio))


def track(gray, plane, *, allow_partial=False, now=None):
    if gray.shape != plane.shape:
        raise IdentityUncertain("Turn the phone back to its original orientation to resume.")
    now = time.monotonic() if now is None else now
    centers, sizes = locate(gray, plane.centers, plane.sizes)
    visible = np.isfinite(centers[:, 0])
    short = min(gray.shape)
    if allow_partial and plane.verified is not None:
        # A letter far inside the page can be the nearest dot-sized blob when
        # the actual corner disappears. Never use that outlier to fit the page.
        near = np.linalg.norm(centers - plane.verified, axis=1) <= 0.03 * short
        if near.sum() == 3 and np.all(
            np.linalg.norm(centers[~near] - plane.verified[~near], axis=1) > 0.08 * short
        ):
            visible = near
    # A blurred marker may still pass the outer contour test. Require some
    # sharp edges on the visible anchors before accepting new ink.
    sharp = []
    for (x, y), area in zip(centers[visible], sizes[visible]):
        radius = max(6, round(np.sqrt(area)))
        x, y = round(float(x)), round(float(y))
        region = gray[max(0, y-radius):y+radius+1, max(0, x-radius):x+radius+1]
        sharp.append(cv2.Laplacian(region, cv2.CV_32F).std())
    if len(sharp) >= 3 and np.median(sharp) < 4:
        raise TrackingLost("Hold the camera steady and let it focus.")
    if not visible.all():
        if (not allow_partial or visible.sum() != 3 or plane.verified is None
                or not 0 <= now - plane.verified_at <= 8):
            raise TrackingLost("Show all four dots on the same sheet to resume.")
        # Always fit against the last complete observation. Never chain inferred
        # corners or let partial observations renew their own time limit.
        anchors = plane.verified
        motion, _ = cv2.estimateAffinePartial2D(anchors[visible], centers[visible])
        if motion is None:
            raise TrackingLost("Show all four dots to check alignment.")
        predicted = cv2.transform(anchors[None], motion)[0]
        residual = np.linalg.norm(predicted[visible] - centers[visible], axis=1)
        displacement = np.linalg.norm(predicted - anchors, axis=1)
        if residual.max() > 0.004 * short or displacement.max() > 0.03 * short:
            raise TrackingLost("Paper moved while a dot was hidden. Show all four dots.")
        try:
            validate(predicted, gray.shape)
        except ValueError as exc:
            raise TrackingLost("Bring the whole sheet back into view.") from exc
        return replace(plane, centers=predicted, partial=True)
    try:
        validate(centers, gray.shape)
    except ValueError as exc:
        raise TrackingLost("Show the original four corners to resume.") from exc
    # Check that all four moved together. A perfect four-point warp alone can
    # silently map a nearby decimal or letter onto a missing corner.
    motion, _ = cv2.estimateAffinePartial2D(plane.centers, centers, method=cv2.LMEDS)
    if motion is None:
        raise TrackingLost("Show all four corners to resume.")
    predicted = cv2.transform(plane.centers[None], motion)[0]
    if np.max(np.linalg.norm(predicted - centers, axis=1)) > 0.012 * short:
        raise TrackingLost("The corners moved unevenly. Bring the paper back into view.")
    if abs(np.arctan2(motion[1, 0], motion[0, 0])) > np.deg2rad(14):
        raise IdentityUncertain("Return the sheet to its original orientation.")
    return replace(plane, centers=centers, sizes=0.85 * plane.sizes + 0.15 * sizes,
                   verified=centers, verified_at=now, partial=False)


def transform(plane):
    bottom = plane.height - 1
    target = np.float32([[0, 0], [999, 0], [999, bottom], [0, bottom]])
    return cv2.getPerspectiveTransform(plane.centers, target)


def writable_outline(plane, patch=None):
    """Map the actual cropped ink area back onto the phone's live video."""
    top = round(0.06 * plane.height)
    x, y, w, h = patch or (0, 0, *plane.size)
    left, top = 60 + x, top + y
    right, bottom = left + w - 1, top + h - 1
    inset = np.float32([[[left, top], [right, top], [right, bottom], [left, bottom]]])
    corners = cv2.perspectiveTransform(inset, np.linalg.inv(transform(plane)))[0]
    return (corners / plane.shape[::-1]).tolist()


def warp(gray, plane):
    paper = cv2.warpPerspective(gray, transform(plane), (1000, plane.height))
    margin = round(0.06 * plane.height)
    return paper[margin:-margin, 60:-60]


def rectify(gray, plane):
    return warp(gray, track(gray, plane))


def ink(gray):
    background = cv2.GaussianBlur(gray, (0, 0), 10)
    return np.where((gray < 165) & (cv2.subtract(background, gray) > 42), 255, 0).astype("uint8")


def subtract(current, reference):
    old = cv2.dilate(reference, np.ones((5, 5), np.uint8))
    return cv2.bitwise_and(current, cv2.bitwise_not(old))


def png(mask):
    rgba = np.empty((*mask.shape, 4), np.uint8)
    rgba[:, :, :3] = (104, 44, 20)
    rgba[:, :, 3] = mask
    data = cv2.imencode(".png", rgba)[1].tobytes()
    if len(data) > 2 * 1048576:
        raise ValueError("Too much detail. Try a clearer sheet.")
    return data
