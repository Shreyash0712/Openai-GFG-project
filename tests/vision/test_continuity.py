import cv2
import numpy as np
import pytest

from service.app.capture import Capture, observe
from service.app.vision import TrackingLost, calibrate, propose, track, warp


def paper():
    image = np.full((600, 800), 245, np.uint8)
    for point in [(80, 60), (720, 60), (720, 540), (80, 540)]:
        cv2.circle(image, point, 10, 0, 2)
    return image


def aligned(image):
    return track(image, calibrate(image, propose(image)), now=10)


def test_partial_nudge_is_bounded_and_reanchors():
    image = paper()
    plane = aligned(image)
    image[500:, :120] = 245
    cv2.circle(image, (400, 300), 3, 0, -1)
    moved = np.roll(image, (5, -8), axis=(0, 1))
    for now in [11, 14, 17.9]:
        plane = track(moved, plane, allow_partial=True, now=now)
        assert plane.partial and warp(moved, plane)[330, 440] < 20
    with pytest.raises(TrackingLost):
        track(moved, plane, allow_partial=True, now=18.1)
    restored = track(paper(), plane, now=19)
    assert not restored.partial and restored.verified_at == 19
    assert track(image, restored, allow_partial=True, now=20).partial


def test_partial_rejects_excess_motion_inconsistent_anchors_and_two_missing():
    image = paper()
    plane = aligned(image)
    image[500:, :120] = 245
    with pytest.raises(TrackingLost):
        track(np.roll(image, 32, axis=1), plane, allow_partial=True, now=11)
    image[:100, :130] = 245
    with pytest.raises(TrackingLost):
        track(image, plane, allow_partial=True, now=11)
    cv2.circle(image, (92, 60), 10, 0, 2)
    with pytest.raises(TrackingLost):
        track(image, plane, allow_partial=True, now=11)


def test_distant_letter_does_not_become_hidden_corner():
    image = paper()
    plane = aligned(image)
    image[500:, :120] = 245
    cv2.circle(image, (155, 460), 10, 0, 2)
    result = track(image, plane, allow_partial=True, now=12)
    assert result.partial and np.allclose(result.centers, plane.centers)


def test_reference_requires_stability_and_ignores_used_paper():
    patch = np.full((400, 500), 240, np.uint8)
    state, _ = observe(patch, Capture())
    cv2.line(patch, (60, 70), (180, 70), 10, 2)
    state, _ = observe(patch, state)
    assert state.reference is None
    for _ in range(4):
        state, image = observe(patch, state)
        assert image is None
    assert state.reference is not None and not state.confirmed.any()
    patch[120:300, 250:390] = 60
    with pytest.raises(TrackingLost, match="hands"):
        observe(patch, Capture())


def test_long_gap_breaks_reference_and_tentative_confirmation():
    patch = np.full((200, 320), 240, np.uint8)
    state, _ = observe(patch, Capture(), now=10)
    state, _ = observe(patch, state, now=14)
    assert state.reference is None
    state, _ = observe(patch, state, now=14.2)
    assert state.reference is None
    state, _ = observe(patch, state, now=14.4)
    cv2.circle(patch, (150, 100), 3, 0, -1)
    state, _ = observe(patch, state, now=15)
    state, image = observe(patch, state, now=20)
    assert image is None and not state.confirmed.any()
    state, image = observe(patch, state, now=20.2)
    assert image and state.confirmed[100, 150]


def test_confirmed_marks_survive_coverage_and_hidden_ink_waits_for_reveal():
    patch = np.full((400, 500), 240, np.uint8)
    state, _ = observe(patch, Capture())
    state, _ = observe(patch, state)
    state, _ = observe(patch, state)
    transient = patch.copy()
    cv2.line(transient, (12, 80), (140, 80), 0, 3)
    state, image = observe(transient, state)
    assert image is None
    cv2.circle(patch, (200, 140), 3, 20, -1)
    state, image = observe(patch, state)
    assert image is None
    state, image = observe(patch, state)
    assert image and state.confirmed[140, 200] and not state.confirmed[80].any()
    cv2.line(patch, (155, 190), (238, 190), 10, 1)
    covered = patch.copy()
    cv2.ellipse(covered, (190, 180), (75, 110), 15, 0, 360, 55, -1)
    cv2.line(covered, (320, 180), (355, 180), 15, 2)
    for _ in range(3):
        state, _ = observe(covered, state)
    assert state.confirmed[140, 200] and state.confirmed[180, 330]
    assert not state.confirmed[190].any()
    assert not state.confirmed[:, :185].any()
    for _ in range(2):
        state, _ = observe(patch, state)
    assert state.confirmed[190, 200] and state.confirmed[180, 330]


def test_reference_landmarks_veto_drift_even_when_dots_stay_fixed():
    image = paper()
    cv2.putText(image, "3 + 2 = 5", (220, 220), cv2.FONT_HERSHEY_SIMPLEX, 1, 20, 2)
    plane = aligned(image)
    patch = warp(image, plane)
    state, _ = observe(patch, Capture())
    state, _ = observe(patch, state)
    state, _ = observe(patch, state)
    image[170:230] = np.roll(image[170:230], 5, axis=1)
    tracked = track(image, plane)
    assert np.allclose(tracked.centers, plane.centers)
    with pytest.raises(TrackingLost, match="Earlier writing"):
        observe(warp(image, tracked), state)


def test_blurry_frame_cannot_update():
    image = paper()
    with pytest.raises(TrackingLost):
        track(cv2.GaussianBlur(image, (0, 0), 6), aligned(image), allow_partial=True, now=11)


def test_gradient_and_dark_sleeve_leave_only_exposed_thin_ink():
    patch = np.tile(np.linspace(155, 245, 500, dtype=np.uint8), (400, 1))
    state, _ = observe(patch, Capture())
    state, _ = observe(patch, state)
    state, _ = observe(patch, state)
    patch[100:, :180] = cv2.cvtColor(np.uint8([[[180, 60, 20]]]), cv2.COLOR_BGR2GRAY)[0, 0]
    cv2.line(patch, (300, 180), (340, 180), 10, 1)
    for _ in range(3):
        state, _ = observe(patch, state)
    assert not state.confirmed[:, :250].any()
    assert state.confirmed[180, 320]


def test_resting_pen_silhouette_does_not_persist_but_thin_fraction_survives():
    image = paper()
    plane = aligned(image)
    state = Capture()
    for _ in range(3):
        state, _ = observe(warp(image, plane), state)
    cv2.line(image, (200, 170), (390, 170), 30, 1)
    covered = image.copy()
    cv2.line(covered, (400, 300), (560, 410), 30, 5)
    for frame in [covered, covered, image]:
        state, _ = observe(warp(frame, plane), state)
    assert state.confirmed[:200].any()
    assert not state.confirmed[250:].any()
