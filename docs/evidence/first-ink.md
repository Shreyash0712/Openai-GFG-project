# First ink · 6 December 2026

**P1 active.** The entrant requested code first, named a Lava Virat Curve for later testing and approved a generated worksheet. Codex implemented and tested the local slice against the existing plan, starting from the working tree at `8ce18b9`. Model and effort settings were unverified. The entrant has yet to review the physical result.

## What ran

On Windows, a separate source copy with fresh dependency directories passed `uv sync --locked`, `npm.cmd ci` and `npm.cmd run check`. The workspace also passed the full check. Python 3.12.12, uv 0.9.11, Node 22.18.0, npm 10.9.3, Chrome 158.0.8127.108. The check builds TypeScript and Vite, then runs **14 pytest cases, 2 Vitest cases and 1 Playwright lesson**. Logs included a Starlette test-client deprecation warning, ignored library module directives and Windows socket reset messages as browser connections closed. Both full runs exited successfully.

The browser lesson used two isolated Chrome contexts at 1360 × 900 and 390 × 844, a temporary loopback TLS certificate and synthetic 800 × 600 video. The original [worksheet](../../assets/sample/decimals.pdf) contains two upright 600 × 800 point pages. Both pages were rendered and inspected with Poppler. The app exercised page one.

[Studio](studio.png) · [Phone alignment](alignment.png) · [Whiteboard](board.png) · [Worksheet placement](worksheet.png)

## Executed subsets

| Group | Observation |
|---|---|
| T01, T03 | Assisted taps, invalid order, four quarter turns, stale token rejection and a synthetic perspective landmark. Euclidean error was 0.083 canonical px for that landmark. |
| T04 | The unchanged synthetic reference added zero pixels. The decimal survived subtraction, existing marks and corner dots stayed out, and a missing corner held the group. |
| T02, T10 | Tested invitation renewal, reuse and expiry, origin and role rejection, revoked tokens, malformed images, size bounds, consent before camera access, track release on Stop and room end. A delayed worker result was discarded after rebinding. |
| T08 | Initial studio and aligned mobile states passed the smoke test's serious and critical axe checks. Keyboard, screen readers and the full viewport matrix remain open. |
| T09 | Fresh-run service receipt times in ms, including freeze and reference work, were 125, 62, 110, 265, 47 and 78. An earlier cold freeze took 2531 ms. Physical reveal latency remains unmeasured. |
| T10, T14 | During the sample import and second interval the studio traffic check allowed local blob reads, same-origin static asset GETs and tightly shaped arm/finish messages. It found no PDF upload, filename or worksheet text in the monitored traffic. Adversarial document coverage remains open. |
| T15 | The browser checked raster borders, dragged the second answer box and compared the fitted overlay bounds with independent expected coordinates. Maximum absolute component error was 0.015 CSS px at fit and 0.0125 CSS px after one zoom step, rounded. Export remains future work. |

These are development fixtures. Physical precision, recall, small-symbol survival, setup time and long-run stability remain open. T05–T07, T11–T13, T16 and T17 still need their planned suites.

## Findings and corrections

- npm 10 failed resolving optional Vitest peers. Project-local peer resolution and exact locks passed clean installation.
- The integration fixture initially used the test client's default WebSocket host. Explicitly targeting the configured origin fixed the fixture while retaining exact service checks. The sandbox stalled the Windows async client, so verification ran with normal loopback access.
- A static simulated camera initially stalled playback. The fixture now supplies continuing frames. A separate mobile browser context also allowed axe to complete.
- Finishing while a frame was processing could strand the next interval waiting for a receipt. The phone now clears pending work on epoch changes and drops late encodes. The service checks identity again after processing. The two-interval lesson and delayed-worker regression passed.
- Visual review caught a test selection 26 page units above the intended answer box. The corrected check verifies the printed borders at y 508 and 700 before measuring the overlay.

## Original P1 protocol and limits

One Python process owns one room. The studio keeps its placement in upright page coordinates and sends an opaque group ID. The phone sends a single frozen JPEG with its header, then submits ordered taps and confirms the rectified inset. The host's baseline button authorizes the next aligned frame as the reference. Frames carry sequence, epoch and binding. Only changed transparent masks go to the host. A missing corner requires finishing and recalibrating.

This prototype uses one outstanding camera frame, rejects duplicate sockets and keeps grants in memory. Closing the host ends the room. Stopping or hiding the camera requires pairing again. A new interval replaces the previous temporary overlay. Durable acknowledgements, reconnect recovery, command replay, automatic alignment, multi-frame stabilization and general PDF editing belong to later work. The current threshold can include hand edges and lose covered marks. Use staged material on a private network.

## Physical gate

Follow the [trial guide](../android-trial.md). Record an observed teaching task, privacy preference, available time, reachable HTTPS origin, Android and Chrome versions, camera dimensions, support, lighting, pen, tap retries, decimal and arrow readability, stop behavior, placement and reveal delay. Label handheld results exploratory. Reforecast after the first physical result and review before P2. Hosting and submission remain pending.

## Phone feedback

**7 December 2026.** The original detector rejected the entrant's hollow circles because their ink coverage ranged from 23.6% to 36.2%, below the 48% cutoff. The new detector uses outer shape, local contrast and relative corner geometry. It suggested all four corners on the supplied photograph and a JPEG quality 82 round trip. The photograph stayed outside the repository. Synthetic fixtures cover broken rings, uneven light, movement and a misleading nearby mark.

The old camera stopped sending on a missed corner. It now continues looking while the laptop holds its last image. Two consecutive valid frames restore the same interval. Loss before the first reference delays readiness. A frozen sample lasts until confirmation, retake, disconnect or room expiry. The studio explicitly asks the teacher to start each interval with a clear view. The phone shades the excluded margins during capture.

`npm.cmd run check` passed 17 pytest cases, two Vitest cases and one two-client Chrome lesson. The integration test initially hit the transport rate limit when simulating a long obstruction. Running at the actual phone cadence verified repeated misses and automatic recovery. The browser covered corner four, added a mark, uncovered the corner and verified visible ink plus subsequent PDF placement. Windows reported socket resets on browser shutdown. The restarted service returned ready and served the updated bundle. Physical recovery, handwriting quality and same-sheet identity after major movement remain unverified.

[Suggested corners](corners.png) · [Live writing area](live.png)

## Physical retest

On 7 December 2026 the entrant reported successful real ink transfer from the Lava Virat Curve to both the laptop board and a PDF. Briefly covering a corner during writing still caused choppy updates. The app recovered the visible change later. This confirms the first-ink path and identifies a repeatable interaction to evaluate in P2. Support method, physical latency, placement error and recovery duration remain unmeasured. The PDF traffic check above used the automated lesson.
