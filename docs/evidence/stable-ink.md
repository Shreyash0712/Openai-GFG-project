# Phase 2 · Continuous ink checkpoint

**8 December 2026 · Active.** The entrant asked Codex to start P2 after reporting interruptions on the Lava Virat Curve. This working tree builds on `698b8d3`, which preserves the P1 path for comparison. Codex implemented the changes, ran the checks and inspected both browser layouts. Model effort was unrecorded. No new physical session or entrant review has taken place.

## Covered-corner comparison

The [browser lesson](../../tests/e2e/lesson.spec.ts) uses generated 800 × 600 camera frames, hollow circles, staged blue writing, two Chrome contexts and loopback TLS. It hides the bottom-left circle, draws a decimal and checks the decoded laptop image at the expected pixel before restoring the circle. These and the generated pytest scenes are development inputs. Reserve independent physical sessions and sheets for the [held-out evaluation](../06-testing.md).

| Observation | P1 | P2 |
|---|---|---|
| Board with one hidden dot | Still paused at the five-second timeout | Decimal observed within 1,000 ms |
| Local PDF with one hidden dot | Run stopped at board failure | Decimal observed within 974 ms |
| Loss of two dots | Four dots required | Holds the previous mask, then recovers with two good observations |
| Reusing the sheet | Starting again cleared the displayed interval | Earlier answer stayed in box two. Only the new right-half mark appeared in box one |

Times are single browser polling observations from the final run, including test overhead. They cannot establish physical latency or a percentile. The service reported 24 successful receipt times from 32 to 109 ms, with median 78 ms. Both PDF zoom checks stayed within 0.014 CSS px of the expected placement. No real camera data was used.

## What changed

- Full alignment establishes the mapping. For up to eight seconds, three consistent dots can update it from the last complete view. The inferred corner cannot renew the timer. Excess motion, blur or loss of more evidence can trigger a hold with a visible reason.
- The camera collects a reference from two stable observations. A gap over one second breaks confirmation. Later observations suppress broad dark regions and compare against that original reference. Pixels supported twice accumulate until finish. Only changed full masks are sent.
- Optical flow checks existing reference landmarks for disagreement after alignment. In the synthetic shifted-writing case, dots alone accepted the frame. The landmark check rejected it. Blank sheets lack that independent check.
- Either device can pause uploads. Resume requires full alignment. Finish, pause and revocation invalidate old worker results. Each new interval takes a fresh reference. The source can be the full inset or one of four halves. Each destination stays local to the studio.

## Verification

From the repository root, `npm.cmd run check` passed the production build, 28 pytest cases, two Vitest cases and one Playwright lesson with no skips. Windows, Python 3.12.12, Node 22.18 and Chrome 158.0.8127.108. The run emitted dependency warnings and Windows connection-reset messages during browser socket cleanup. The browser reported no page errors. The restricted sandbox could not use the default uv cache, so the full suite ran with normal local access.

The [vision cases](../../tests/vision/test_continuity.py) exercise partial motion, time limits, blur, drift, old marks, coverage, reveal and changing brightness across the sheet. The [room cases](../../tests/integration/test_room.py) exercise hold, recovery, stale work and access boundaries. Browser checks include assisted orientation, the pause upload gap, local PDF placement and reuse. The second destination was adjusted after visual review to fit inside the printed box.

[Phone with three dots visible](p2-live.png) · [Two separate worksheet destinations](p2-reuse.png)

## Remaining work

Run the [Android trial](../android-trial.md) with real black and blue pens. Separate handheld, helper-held and mounted observations. Record setup actions, corrections, visible delays, interruptions, relock time, false marks, duplicate edges, misses and phone-hide behavior. Queue, drop and per-stage timing measurements remain open.

The eight-second limit and image thresholds are provisional. A stationary pen or narrow shadow may become permanent. Broad strokes can be suppressed. Similar sheets or symmetric rotations can be indistinguishable, especially on blank paper. Finish and realign when changing sheets. Overlapping old ink can hide additions. Work remains in memory.

Keep assisted orientation and four-dot setup for this comparison. Defer the optional marker-free experiment until the physical continuity and reuse trial establishes a reliable baseline. Review these results before P3.

## Phase 2 acceptance review

**8 December 2026 · Still open.** Re-ran `npm.cmd run check` on the working tree based on `698b8d3`. The build and all 31 checks passed again. The covered decimal appeared within 1,089 ms on the simulated board and 1,019 ms on the simulated PDF. Polling overhead and the small sample prevent a physical latency conclusion. No P2 Android result is recorded.

| Area | Evidence and remaining action |
|---|---|
| Alignment and identity · T01, T03, T05 | Partial tracking, blur, drift and recovery have synthetic coverage. FR-04 specifies three valid aligned observations. The current reference and recovery paths can go live after two. Implement and test the required lock count. Add explicit same-sheet confirmation when identity is uncertain after a loss. |
| Ink continuity · T04 | Both browser destinations pass. A separate synthetic probe left a false mark after a narrow object disappeared. Add a regression, improve object rejection and repeat with resting fingers, pens and shadows. |
| Capture boundaries · T05, T10 | Pause, resume and stale worker barriers have automated coverage. Verify phone hiding, stop and recovery on Android. |
| Setup and reuse · T08, T12, T17 | Automatic reference capture, assisted orientation and full or half-sheet reuse work in generated scenes. Measure corrections, taps and time to first ink in a real solution. Verify a second answer, unchanged paper and out-of-area exclusion physically. |
| Responsiveness · T09 | Collect comparable physical delay, interruption, drift and relock observations. Record drops, queue depth and stage timings. Formal held-out thresholds remain in P5. |

**Two diagnostic probes.** These were manual Python checks outside the 31-test suite. On an 800 × 600 gray sheet (value 245), place four filled radius-10 dots at the 10% and 90% corners. Establish a blank inset reference. Show a dark line (value 30, thickness 5) from (400, 300) to (560, 410) for two observations 200 ms apart, then remove it. The confirmed mask retained 3,396 pixels. This models a stationary pen-like silhouette and demonstrates the ambiguity of persistence alone. Repeat with actual pens before choosing a fix.

On an 801 × 601 blank sheet with identical dots at x = 80 and 720, y = 60 and 540, a half-turn produced identical pixels and passed tracking. A symmetric view cannot establish identity on its own. Keep automatic recovery for reliable cases and prompt after ambiguous changes. A visible orientation cue can help.

The [hover experiment](../phases/pen-hover.md) is planned separately. Its cursor cannot resolve contact by itself. Keep P2 open until the capture gaps and physical review are addressed.


## Android result and follow-up fixes � 8 December 2026

The entrant personally tested Android capture and confirmed writing worked with one dot covered. The entrant requested progression through P3. This supersedes the earlier pending status for that scenario. No additional device timings, support conditions or separate surface results were supplied.

After that trial Codex changed initial lock and recovery to three aligned observations, added a same-sheet prompt after prolonged loss or conflicting orientation evidence, and filtered isolated long, thick, straight silhouettes. The earlier false-mark probe is now a regression alongside a thin fraction bar. The filter can miss other pen shapes or exclude a similar drawn line. A perfectly symmetric swap with no observable interruption remains indistinguishable. Finish and realign after changing sheets.

The physical result applies to the build tested by the entrant. Retest these later safeguards, quantify latency and drift, and keep the formal mounted evaluation in P5. The hover experiment belongs after the P3 editor, alongside P4 placement checks. It remains separate from ink confirmation.

After these fixes, `npm.cmd run check` passed 29 pytest cases, two Vitest cases and one Chrome lesson. The browser observed the covered decimal within 1,088 ms on the board and 1,004 ms on the PDF.
