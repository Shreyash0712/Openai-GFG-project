# P2 · Continuous handwriting, simpler setup and paper reuse

**Started 8 December 2026.** Originally planned for Dec 11–15 and estimated at 22–30 hours. Reassess after the first physical comparison. See the [implementation checkpoint](../evidence/stable-ink.md).

**Goal.** A teacher can write a complete solution at a natural pace. When a hand briefly hides one corner, visible new strokes still reach the board or PDF as long as the sheet can be located reliably. Confirmed strokes stay visible. Routine recovery needs no taps.

## Current status

**Android continuity confirmed on 8 December.** The covered-corner regression passes on both digital surfaces. See the [acceptance review](../evidence/stable-ink.md#phase-2-acceptance-review) for remaining implementation and device checks. The [pen hover preview](pen-hover.md) is a separate follow-up to the physical comparison.

## Original starting point

The entrant confirmed real ink on the board and PDF using a Lava Virat Curve over USB. In [the P1 trial](../evidence/first-ink.md#physical-retest), covering one corner caused visible writing to arrive in bursts. P1 already supports hollow circles, automatic corner suggestions, manual corrections, a shaded writing area and automatic recovery after all four corners return. Preserve those paths.

**First regression, now covered.** Cover corner four, add an exposed decimal elsewhere, and assert that the laptop receives it **before the corner returns**. The P1 browser test checked the result only after uncovering. Keep a separate case that genuinely loses alignment and exercises hold and recovery.

| Starting point | What to inspect |
|---|---|
| [Vision](../../service/app/vision.py) | Tracking expects four matches. Ink subtraction produces a single observation. |
| [Room coordinator](../../service/app/rooms.py) | A failed match holds the whole group. Each changed mask replaces the previous snapshot. Preserve epoch and binding checks for late workers. |
| [Phone](../../web/src/Camera.tsx) and [studio](../../web/src/Studio.tsx) | Keep camera consent, private pairing, local PDF placement and clear writing feedback. |
| [Vision tests](../../tests/vision/test_paper.py), [room tests](../../tests/integration/test_room.py), [browser lesson](../../tests/e2e/lesson.spec.ts) | Extend coverage across the complete path. Run `npm.cmd run check` from the root. See [setup](../../README.md). |

Before tuning, separate consent-safe development scenes from the held-out evaluation sessions. Record the P1 comparison on the same inputs. Label handheld, helper-held and mounted results separately.

## Implementation order

1. **Continue through a covered corner.** Establish the paper coordinates once. Track visible anchors and stationary paper features. When the sheet appears stationary, briefly reuse the last verified mapping while checking displacement and elapsed time. Mask the hand locally. Keep updating exposed areas. Hold the entire group only when placement becomes uncertain. Record why each hold occurred.
2. **Accumulate confirmed handwriting.** Compare aligned frames with the interval's original reference. Keep tentative additions separate until supported across frames. Merge accepted pixels into a persistent group mask. Preserve decimals, minus signs and thin fractions. Keep the last confirmed image through coverage. Submit bounded, increasing full revisions and discard stale results. P3 handles durable storage.
3. **Compensate for movement.** Use visible dots, edges, paper texture or previously confirmed stationary writing as anchors. Exclude moving fingers, the pen and fresh marks from motion estimates. Test optical flow with outlier rejection against the simpler tracker. Three reliable non-collinear correspondences can support a short affine update. A fresh unrestricted projective fit needs four or more well-spaced correspondences. Check independent landmarks, drift, orientation and blur. Re-anchor when full evidence returns. Keep the PDF destination fixed. Request confirmation only when sheet identity or orientation is ambiguous.
4. **Reject hands, sleeves and shadows.** Normalize local brightness and reject moving or uncertain regions before committing ink. Revisit covered areas as they clear. Test black and blue pens, a blue sleeve, resting fingers and changing light. Never infer hidden strokes from pen motion.
5. **Simplify setup and capture the reference automatically.** Aim for pair, show paper, choose destination and write. When the user starts a group, bind the target and collect a short stable hands-clear reference automatically. Make readiness obvious on both devices. Prompt only for uncertainty, with manual correction and recapture available. Preserve explicit camera consent, pause, stop, revocation and stale-frame barriers. Pause suspends uploads. Resume the same interval only with reliable identity.
6. **Experiment with marker-free setup.** Try finding the full sheet outline, checking its orientation and fitting the writable area. Compare a contrasting desk with white-on-white paper, partial edges, clutter and shadows. Offer the existing dot workflow when confidence is low. Keep the experiment optional until it proves reliable. Record results or the reason for deferral. Protect time for required reuse and physical checks.
7. **Reuse paper.** Default to the full inset. Let the teacher choose a clear patch for a second answer. Finish the previous group, bind the new source and destination, and take a fresh reference that includes earlier marks. Verify old ink and marks outside the patch stay absent.

The [pen hover preview](pen-hover.md) will estimate where the next mark could land. Only observed writing supplies the annotation. Physical erasure recognition and OCR remain deferred. Keep editing, durable recovery and general PDF export in the website in P3–P4.

## Acceptance and evidence

| Check | Required observation |
|---|---|
| T01, T03 · Alignment | Preserve automatic and assisted setup, including uneven rings and rotated views. Check interior landmarks through vibration, a nudge and partial coverage. Hold on unexplained rotation, sheet swap or excessive drift. |
| T04 · Continuity | On both board and PDF, show exposed new writing while one corner remains covered on a reliably aligned sheet. Existing ink survives hand coverage. A hidden stroke appears after reveal. Check for false permanent marks and duplicate outlines. |
| T05, T10 · Boundaries | Exercise pause, resume, phone hide, finish, revoked grants, stale samples and late results after a target change. Uncertain alignment preserves the last good mask and prevents misplaced writes. |
| T08, T12 · Ease of use | Record setup actions, corrections, time to first ink and interruptions during a whole solution. Verify automatic reference readiness and manual recovery. |
| T09 · Responsiveness | Compare P1 and P2 on matching scenes. Record visible reveal-to-display delay, misses, longest interruption while writing is visible, hold frequency and duration, relock time, drops, queue depth and stage timings. Report physical and synthetic timing separately. |
| T17 · Reuse | An unchanged used sheet adds zero ink. A second answer in a different patch appears only at its intended destination. |

**Physical demo.** Write a fraction and a decimal while naturally covering a corner. Keep it covered long enough to see the exposed decimal arrive. Cover previously captured text, reveal it and nudge the sheet. Repeat over a PDF box, then use a second patch. Record any taps, freezes, drift or missing symbols. Separately force genuine tracking loss and demonstrate recovery.

**Exit.** Run the full suite, inspect both clients and repeat the physical demo. Record before-and-after measurements, failures and remaining uncertainty in [evidence](../evidence/README.md) and [progress](../PROGRESS.md). Resolve or escalate missed targets. P5 retains formal held-out acceptance against the [existing thresholds](../06-testing.md). Review before P3.

**Rollback.** Preserve failing fixtures and measurements. Fall back to assisted dots if page detection fails. Restore conservative holds if partial tracking places ink incorrectly. Keep the prior evaluated capture path available for comparison.

**Trace.** US-01 through US-04 and US-10. FR-01, FR-04 through FR-06, FR-08 and FR-18. NFR-01 through NFR-03 and NFR-06. See [architecture](../03-architecture.md), [state flows](../02-user-flows.md), [protocol](../04-data-and-api.md) and [decisions](../07-risks-and-decisions.md).
