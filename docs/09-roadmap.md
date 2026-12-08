# Delivery roadmap | 6 December 2026 to 3 January 2027

[Progress](PROGRESS.md) · [Eight-stage lifecycle](08-lifecycle.md) · [Requirements](01-requirements.md)

**Deadline supplied by entrant — 3 January 2027.** Plan in India time. Confirm the exact closing hour. Target submission readiness on 31 December and aim to submit by 2 January with approval. Do not depend on January 3 being a full working day.

## Sequence and time budget

The eight stages describe the engineering lifecycle. The six increments below divide implementation into reviewable pieces. Testing, review and documentation recur in each one. Dates are proposed windows, including approval time, and may move. Hours are estimates, not a commitment from the entrant.

| Window | Work | Effort | Exit checkpoint |
|---|---|---:|---|
| Dec 6 | Understand and Plan, start evidence record | Planning | Revised product direction approved. Review stack and authorize first increment |
| Dec 7–10 | [P1 Real ink and placement proof](phases/01-first-ink.md) | 17–23 h | Entrant confirmed Android ink on the board and PDF on Dec 7. |
| Dec 11–15 | [P2 Continuous handwriting and reuse](phases/02-stable-ink.md) | 22–30 h | Visible ink continues through a covered corner, confirmed marks persist, automatic reference capture and a second paper patch work. |
| Dec 16–19 | [P3 Whiteboard editor and recovery](phases/03-page-recovery.md) | 19–26 h | Editable groups, reversible changes, durable pages. |
| Dec 20–23 | [P4 PDF placement and export](phases/04-teaching.md) | 22–30 h | Local PDF workflow, precise region targeting, accessible controls and verified copies. |
| Dec 24–27 | [P5 Evaluation and replay](phases/05-validation.md) | 16–22 h | Frozen mounted benchmark, user trials, security review and labelled demo. |
| Dec 28–31 | [P6 Release and automation](phases/06-release.md) | 12–17 h | Clean release, verified links if published, actual CI evidence. |
| Jan 1–2 | Fix release blockers, retest, obtain final approval, submit | Reserve | Verify the three links and submission receipt privately. |
| Jan 3 | Reported deadline | Contingency only | Do not assume midnight cutoff. |

Estimated implementation total **108–148 hours**, roughly 4.3–5.9 hours/day over Dec 7–31 including weekends. Reforecast after P1 using actual throughput. Do not advance automatically if approvals take longer.

## Critical decisions

**Dec 8 revision.** The entrant confirmed Android continuity after the [acceptance review](evidence/stable-ink.md#phase-2-acceptance-review). Reassess the original estimate after measuring continuity on Android. Marker-free page detection remains optional.

- **Alongside P4 placement work**, prototype the [pen hover preview](phases/pen-hover.md). A temporary ring on the board or PDF shows where the pen could land. Evaluate accuracy, delay and false marks before including it in a release. The original estimates exclude this experiment.
- **P3** puts undo, redo, page management, local autosave and recovery in the laptop website. Paper carries writing and alignment dots only. **P4** extends the same editor to PDFs and verifies export. A cursor must never enter saved work.

- Arrange ordinary paper, an Android trial and an original two-page practice PDF. Use a secure fixed support for formal trials. The builder can start handheld or with a helper. Reserve time with first-time testers before the holiday period.
- By Dec 10 determine if the service is reachable securely and ordinary handwriting is recoverable under slight movement. Verify four taps, orientation and one live PDF landing position before expanding the editor. Save representative error frames only with explicit consent. Stop and propose alternatives if the optical baseline fails.
- By Dec 15 establish the viable pen, light, resolution and recovery envelope. Freeze the evaluation split. Do not spend later weeks hiding an unreliable core behind more UI.
- By Dec 19 verify editable groups and durable history. By Dec 23 verify rotated and cropped PDF export and freeze feature scope. Preserve final time for hardware, review, documentation, shipping and automation.
- If time slips, first remove unapproved stretch work and optional hosting. Then propose narrower replay controls or fewer presentation refinements. Preserve physical capture, safety, data integrity, verification and evidence. Changes to approved requirements need an explicit decision.

## Demonstration script for the release

1. Show a mounted Android phone, plain paper and four hand-drawn dots. Pair privately, confirm orientation and start a blank board. Cover one corner and write a visible decimal. Show it on the board before uncovering the corner. Separately demonstrate a hold when alignment genuinely becomes uncertain.
2. Open the original staged PDF on the laptop. Select question 2's answer box. Select clear space on the same paper, lift the hand and set a fresh reference.
3. Write a large answer. Watch it fit the smaller box with no earlier writing. Finish, recolor, resize, erase a mark and undo. Zoom, pan and return to check placement.
4. Add a second annotation on a rotated page. Export a new PDF, open it separately and compare with the untouched original.
5. Show the staged replay, physical benchmark and one issue traced from observation through fix and automated regression.

## Review rule

For every phase read its dependencies, implement only approved scope, test, inspect the UI, update [progress](PROGRESS.md) and record evidence. Stop with what worked, what failed, any unverified hardware and the proposed next step. Wait for approval. Never publish, submit, delete user material or purchase services on the strength of this roadmap alone.
