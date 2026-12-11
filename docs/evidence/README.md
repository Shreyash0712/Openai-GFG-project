# PaperPilot · Codex Evidence Pack

[Run PaperPilot](../../README.md) · [Project decisions](../07-risks-and-decisions.md) · [Verification plan](../06-testing.md) · [GitHub checks](https://github.com/Shreyash0712/Openai-GFG-project/actions/workflows/check.yml)

## A short review path

The entrant chose the problem, changed the design to ordinary paper, tested Android capture and reported the covered-corner failure. Codex inspected the repository, implemented the capture and editor changes, ran tests, inspected screenshots and prepared the commits. Git uses the entrant's configured identity. The assistance credit is a disclosure. The linked diffs, failures and reproducible checks let a reviewer evaluate the work.

1. Read the [original phone report](first-ink.md#physical-retest) and inspect [Phase 1](https://github.com/Shreyash0712/Openai-GFG-project/commit/698b8d34b016f0e670dedb6315e83af5b91c8c39).
2. Compare the [Phase 2 changes](https://github.com/Shreyash0712/Openai-GFG-project/commit/a1a70cb20e9a6aff79f7f62b4a9349386ec9ce90) with the [before-and-after observations](stable-ink.md). The original browser assertion waited until the corner returned. Codex moved the check earlier, reproduced a five-second timeout, then verified the actual decimal pixel while the corner stayed covered. The entrant later confirmed the improvement on Android.
3. Inspect the [Phase 3 commit](https://github.com/Shreyash0712/Openai-GFG-project/commit/0dcda2ef2fa45f48723d312f393b7382653f1b65) and the [editor and recovery record](notebooks.md). Run `npm.cmd run check` from the repository root after setup. The two-client lesson includes connection loss, real IndexedDB writes, a simulated quota error and an interrupted answer.
4. Follow the [Phase 4 PDF workflow and evidence](teaching.md). Its generated worksheets and two-client lesson cover cropped and rotated pages, local recovery, exports and presentation.

## Where Codex contributed

| Stage | Decision, tool and evidence |
|---|---|
| Understand | The entrant described delays during natural writing. Codex compared that report with the existing test and found the missing observation during coverage. [Phone notes](first-ink.md) |
| Plan | The entrant chose browser controls and ordinary paper. Codex separated camera capture, local history and an optional [pen position experiment](../phases/pen-hover.md). |
| Build | Codex edited [registration](../../service/app/vision.py), [ink confirmation](../../service/app/capture.py), [room barriers](../../service/app/rooms.py) and [browser storage](../../web/src/storage.ts). Each has a separate responsibility that can be tested independently. |
| Test | Generated scenes reproduce coverage without storing a real lesson. WebSocket tests exercise delayed work. Chrome tests use two clients because a passing image algorithm alone cannot establish that the laptop displayed the right mark. [Lesson](../../tests/e2e/lesson.spec.ts) |
| Review | A synthetic stationary line left 3,396 pixels. Codex added a narrow silhouette filter and a thin-line regression. Screenshot review also caught a test destination extending beyond a printed box. [Limits and probes](stable-ink.md) |
| Document | Codex updated [setup and recovery](../../README.md), [progress](../PROGRESS.md) and [contributor guidance](../../AGENTS.md). The notes distinguish human trials from automation. |
| Ship | Source milestones are tracked in Git. A packaged, independently verified competition release remains open. See the [submission checklist](../submission.md). |
| Automate | The [Windows workflow](../../.github/workflows/check.yml) caught a [worksheet import failure](https://github.com/Shreyash0712/Openai-GFG-project/actions/runs/48331846294). The [corrected build passed](https://github.com/Shreyash0712/Openai-GFG-project/actions/runs/48485129406). |

## Model and effort record

The work used OpenAI Codex in the desktop project. The exact selected model and reasoning-effort settings for these sessions were not independently recorded. No settings have been inferred from the output.

| Session and summarized request | Why this approach was used | Human check |
|---|---|---|
| Dec 6–7 · Turn the teaching idea into a plan and prove first ink | Repository instructions, linked requirements and a small end-to-end implementation made phone feasibility testable early | Entrant tested board and PDF and reported ring detection and coverage issues |
| Dec 8 · Improve continuous writing and audit the result | Deterministic OpenCV scenes isolate drift. Playwright checks the laptop pixels. A separate requirements review exposed the lock-count mismatch and ambiguous sheet identity. | Entrant confirmed covered-corner operation on Android. Later safeguards still need a retest |
| Dec 8–9 · Keep controls on the website, implement recovery and record the work | Code edits, failure injection, browser reloads and screenshot inspection test storage and user-visible behavior together | Physical two-page review pending |
| Dec 10 · Continue after Phase 2 | Repository and browser review exposed a missing PNG warning. Codex added it and ran the [recovery regression and full suite](notebooks.md#png-recovery-review--10-december-2026). | Entrant confirmed Phase 2 completion. The two-page Android lesson remains pending. |
| Dec 11 · Start Phase 4 and defer physical verification | Codex added local PDF paging, presentation and export. Generated fixtures let the browser and an independent PDF reader check placement, preserved text and untouched pages. [Phase 4 evidence](teaching.md) | Physical teaching, assistive technology and screen-sharing checks pending |

For future sessions, capture a cropped view of the actual Codex model and effort selector, a short task excerpt and the resulting diff or test output. Record why that setting suited the task, any switch and what changed. Link the dated artifact to its commit. Redact account details, local paths, tokens, QR codes and unrelated conversations. Keep raw recordings private until reviewed.

## Public repository review · 10 December 2026

The entrant made the repository public and requested visible Codex attribution. Codex checked the signed-out GitHub API, preserved the entrant's Git identity and added [homepage credit and a co-author trailer](https://github.com/Shreyash0712/Openai-GFG-project/commit/4396998f934e93575455a5b567b2f97fe47148f4).

The [first hosted run](https://github.com/Shreyash0712/Openai-GFG-project/actions/runs/48331846294) failed while waiting for the worksheet title. Codex compared the local fixture with a fresh Windows-style checkout. Line-ending conversion grew the PDF from 2,626 to 2,719 bytes and invalidated its cross-reference offset. Disabling conversion restored the original SHA-256. A [regression test](../../tests/integration/test_worksheet.py) checks that offset. Some readers can recover a damaged table, so this finding alone cannot explain the browser failure. The browser lesson now uses the visible file chooser and reports import errors directly. The workflow separates build, unit and Chrome results for review.

The [diagnostic run](https://github.com/Shreyash0712/Openai-GFG-project/actions/runs/48484789207) still failed. It exposed a second problem when Chrome tried to import the PDF.js module worker. Codex simulated a Windows file association that labels the worker as generic binary data. The [focused server test](../../tests/integration/test_room.py) failed, so the service now explicitly serves bundled modules as JavaScript while retaining strict content-type checks. This test reproduces a possible cause. The runner's original registry values were not measured.

**Verified outcome.** The [worker fix](https://github.com/Shreyash0712/Openai-GFG-project/commit/ac0613a4099e133b9458ae3b7a0c785a4b0de863) passed the [hosted Windows workflow](https://github.com/Shreyash0712/Openai-GFG-project/actions/runs/48485129406), including the two-client PDF lesson. Locally, `npm.cmd run check` passed the build, 32 pytest cases, five Vitest cases and three Playwright scenarios. No checks were skipped. GitHub warned about older action runtimes. The run completed successfully.

## Original planning record

The entrant selected live paper capture and deferred InkLift. On 6 December the entrant replaced printed calibration sheets with four hand-drawn dots, confirmed a stable mount for normal use and added local PDF annotation. Codex revised the plan, checked OpenCV four-point mapping, PDF.js viewport documentation and pdf-lib page handling, and traced new editing and export requirements to tests. These are design decisions awaiting implementation. Codex consulted organizer material and primary browser and vision documentation, inspected the existing repository and drafted Markdown specifications. This record covers planning only. Exact model and effort settings for this work are unverified. No performance or user results are claimed.

## How to record a real session

Append a short entry when meaningful work happens. Record date and lifecycle stage, requirement and test IDs, problem, actual model and effort as displayed or unknown, capability used and why, a sanitized prompt excerpt or summary, observed output, human correction, command and outcome, and a stable commit or artifact link. For a failed approach explain the symptom and the evidence behind the next decision. Distinguish manual work from Codex work.

For measurements include fixture version, split, device, browser, mount, dot detection or assisted selection, lighting, pen, document geometry, network, sample size, units, failures and raw aggregate data. For visual changes include before and after views using staged writing. Never publish real camera feeds without explicit permission, live pairing codes, personal identifiers, credentials, private chat logs or hidden reasoning.

Before submission, replace pending entries with actual results or candid limitations. Check links as a signed-out reader. Pin reports to the submitted revision. Keep the pack readable without local paths.
