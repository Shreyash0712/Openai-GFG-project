# Phase 3 · Browser editing and recovery

**9 December 2026.** The entrant requested website-only editing and memory after confirming that Android capture continued with one dot hidden. The editor works in browser tests. A physical two-page lesson remains to be checked.

![A restored whiteboard answer with color, weight and placement controls](p3-editor.png)

## What changed

- [Notebook model](../../web/src/notebook.ts) binds each capture to its page, source and placement before uploads start. Finishing creates one undoable answer. Undo and redo retain up to 40 actions. Editing after undo clears the redo branch.
- [Local storage](../../web/src/storage.ts) commits a notebook, its history and its version together in IndexedDB. Only a completed transaction counts as saved. A stale tab fails its version check. The editor retains the latest pending state and offers retry or PNG recovery on failure.
- [Ink rendering](../../web/src/ink.tsx) preserves the original bitmap. Position, proportional size, color, thickness and erase rectangles are separate edits. The page download uses the same rendering rules.
- [Room coordinator](../../service/app/rooms.py) holds the latest full revision in RAM and waits for its durable acknowledgement before releasing a finished answer. Repeated command IDs are checked against a bounded history. Old groups cannot be reused in a room.
- [Studio transport](../../web/src/session.ts) retries a dropped laptop connection with backoff. A returning host receives room state and the latest mask. The laptop grant stays in tab session storage. The notebook stores no grant or raw frames. Phone loss requires fresh pairing and consent. If the room is gone, keep the local revision as interrupted and start a new capture.

The release protocol document describes a broader target. This implementation uses a single atomic notebook record with shared immutable blobs, a version index and bounded history. Large notebooks can be expensive to save. Browser data belongs to one profile and origin. A downloaded PNG is a flattened page. PDF import still opens the first upright page only.

## How to check the implementation

From the repository root after [setup](../../README.md), run `npm.cmd run check`. Its browser lesson uses generated camera images, a local test certificate and the original practice worksheet.

| Failure to guard against | Reproducible check |
|---|---|
| Late work reaches another page or overwrites an edit | [Room tests](../../tests/integration/test_room.py) and [notebook tests](../../web/src/notebook.test.ts) |
| A new edit corrupts redo or a long undo chain | Twenty actions through structured cloning, plus browser reload with redo pending |
| The camera keeps sending after the laptop loses its connection | [Two-client lesson](../../tests/e2e/lesson.spec.ts) interrupts the socket, checks pause and reconnects |
| Drawn symbols act as controls | The camera fixture draws an undo arrow, Save and a boxed Next. The active page stays fixed and the marks arrive as ink |
| Erasing alters other content or loses the original | The lesson erases an answer, checks transparent pixels, undoes, reloads and checks restored styling |
| Storage fails or another tab writes first | [Browser storage cases](../../tests/e2e/notebooks.spec.ts) inject a failed transaction, exercise PNG recovery and retry, and reject a stale tab |

## Local result · 9 December 2026

The production build and all 38 checks passed with no skips on Windows, Python 3.12.12, Node 22.18 and Chrome 158.0.8127.108. The suite comprised 30 pytest cases, five Vitest cases and three Playwright scenarios. Codex inspected the restored editor screenshot. The last run observed the covered decimal within 1,592 ms on the board and 995 ms on the PDF. Browser polling includes test overhead. These two observations cannot establish physical p95 latency.

The run emitted a Starlette test-client deprecation warning, build warnings and Windows socket reset messages during browser connection cleanup. The lesson reported no browser page errors. The mock quota exception exercises the failed-write path. Real disk exhaustion, long sessions, service restart on physical hardware and assistive technology still need independent checks.

## PNG recovery review · 10 December 2026

The entrant confirmed Phase 2 was complete and asked to continue. Codex reviewed the Phase 3 checkpoint at `c21fbc1` and found that **Save PNG** could silently export pending or interrupted ink. The studio now asks for confirmation when edits are pending, an answer is open or this page contains an interrupted answer. The [browser recovery test](../../tests/e2e/notebooks.spec.ts) injects a quota error, verifies the warning, accepts the download and retries the notebook save. This covers the Phase 3 portion of FR-11 and T07.

The normal workspace sandbox stalled on Windows loopback socket creation. With local loopback access, `npm.cmd run check` completed the production build, 32 pytest cases, five Vitest cases and three Playwright scenarios. No checks were skipped. The two-client lesson used generated camera frames and a simulated connection loss. Exact Codex model and effort settings were unverified.

## Physical review still needed

Use the same USB setup. Write an answer on page one, finish, move it and change its color. Add a second page, write again and briefly interrupt the laptop connection. Check the last visible mark, resume and finish. Refresh, revisit page one, erase part of the answer, undo, redo and download the page. Compare the PNG with the editor. Record missing marks, recovery time, confusing controls and the browser and support used. Keep real invitations and private handwriting out of public evidence.
