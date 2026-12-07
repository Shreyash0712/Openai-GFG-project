import cv2
import numpy as np
import pytest

from service.app.vision import calibrate, rectify, ink, subtract, propose, track, writable_outline


def sheet():
    paper = np.full((600, 800), 245, np.uint8)
    for point in [(80, 60), (720, 60), (720, 540), (80, 540)]:
        cv2.circle(paper, point, 10, 10, -1)
    return paper


points = [[0.1, 0.1], [0.9, 0.1], [0.9, 0.9], [0.1, 0.9]]


@pytest.mark.parametrize("order", [[0, 2, 1, 3], [0, 3, 2, 1], [0, 1, 1, 3]])
def test_bad_order(order):
    with pytest.raises(ValueError):
        calibrate(sheet(), [points[i] for i in order])


@pytest.mark.parametrize("turn", range(4))
def test_orientation(turn):
    paper = sheet()
    cv2.circle(paper, (240, 180), 6, 0, -1)
    rotated = np.rot90(paper, turn).copy()
    corners = points[-turn:] + points[:-turn]
    plane = calibrate(rotated, corners)
    mask = ink(rectify(rotated, plane))
    y, x = np.where(mask)
    # Independent quarter-position landmark after a 6% inset.
    assert abs(x.mean() - 0.19 * 999) < 2
    assert abs(y.mean() - 0.19 * 749) < 2


def test_decimal_and_old_marks():
    paper = sheet()
    cv2.line(paper, (180, 140), (220, 140), 0, 4)
    plane = calibrate(paper, points)
    reference = ink(rectify(paper, plane))
    assert not subtract(reference, reference).any()
    cv2.circle(paper, (400, 300), 3, 0, -1)
    added = subtract(ink(rectify(paper, plane)), reference)
    assert added[330, 440] and 20 < np.count_nonzero(added) < 120
    assert not added[:200].any()


def test_missing_corner():
    paper = sheet()
    plane = calibrate(paper, points)
    assert not ink(rectify(paper, plane)).any()
    paper[:100, :130] = 255
    with pytest.raises(ValueError, match="dot"):
        rectify(paper, plane)


def test_perspective_landmark():
    paper = sheet()
    cv2.circle(paper, (480, 220), 5, 0, -1)
    corners = np.float32([[104, 74], [682, 42], [733, 532], [53, 549]])
    matrix = cv2.getPerspectiveTransform(np.float32(points) * np.float32([800, 600]), corners)
    tilted = cv2.warpPerspective(paper, matrix, (800, 600), borderValue=245)
    plane = calibrate(tilted, corners / [800, 600], 4 / 3)
    y, x = np.where(ink(rectify(tilted, plane)))
    expected = np.array([400 / 640 * 999 - 60, 160 / 480 * 749 - 45])
    error = np.linalg.norm([x.mean(), y.mean()] - expected)
    print(f"Interior landmark error {error:.3f} canonical px")
    assert error < 2


def test_hollow_and_broken_rings_with_uneven_light():
    paper = np.tile(np.linspace(145, 245, 800, dtype=np.uint8), (600, 1))
    for i, (x, y) in enumerate(points):
        cv2.ellipse(
            paper,
            (round(x * 800), round(y * 600)),
            (12 + i, 11),
            12,
            0,
            335 if i == 1 else 360,
            45,
            2,
        )
    cv2.circle(paper, (360, 210), 2, 0, -1)
    jpeg = cv2.imencode(".jpg", paper, [cv2.IMWRITE_JPEG_QUALITY, 82])[1]
    gray = cv2.imdecode(jpeg, 0)
    suggestion = propose(gray)
    assert np.allclose(suggestion, points, atol=0.005)
    plane = calibrate(gray, suggestion)
    assert np.allclose(writable_outline(plane)[0], [0.148, 0.148], atol=0.004)
    assert propose(np.full_like(gray, 220)) == []


def test_incremental_motion_preserves_landmark():
    paper = sheet()
    cv2.circle(paper, (400, 300), 5, 0, -1)
    plane = calibrate(paper, points)
    for dx, dy in [(-45, -25), (0, 0), (48, 30), (61, 32)]:
        moved = cv2.warpAffine(
            paper, np.float32([[1, 0, dx], [0, 1, dy]]), (800, 600), borderValue=245
        )
        plane = track(moved, plane)
        y, x = np.where(ink(rectify(moved, plane)))
        assert abs(x.mean() - 440) < 2 and abs(y.mean() - 330) < 2


def test_missing_marker_cannot_snap_to_nearby_writing():
    paper = sheet()
    plane = calibrate(paper, points)
    paper[:100, :130] = 255
    cv2.circle(paper, (145, 112), 10, 0, -1)
    with pytest.raises(ValueError, match="unevenly"):
        track(paper, plane)
