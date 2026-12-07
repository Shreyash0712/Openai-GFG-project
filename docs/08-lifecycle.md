# PaperPilot across the eight competition stages

[Project index](../README.md) · [Progress](PROGRESS.md) · [Evidence pack](evidence/README.md)

## What the organizers require

The [challenge page](https://www.geeksforgeeks.org/build-with-codex-access-code) gives the scoring and one-month window from workshop attendance. The [submission form](https://docs.google.com/forms/d/e/1FAIpQLScmhNGybHj5MBDIqfYy_u_bZWBR7xec9_VbiInaSVbRYESVjg/viewform) names the stages, asks for individual work started in that window, and requires three accessible links.

1. A public GitHub repository containing source, tests, meaningful history and AGENTS.md.
2. A Codex Evidence Pack showing stages, capabilities and models actually used.
3. A live experience or runnable release with clear setup.

Keep confidential code, customer information and credentials out of the project. Confirm the workshop date, eligibility window and submission cutoff with the entrant. A month is relative to the workshop, independent of this plan. The form also requests registration and attendance details. Enter those privately during submission. No publication or submission is authorized by this plan.

## How we will work

The rows below are our working plan. The names and judging weights come from the organizers. The proposed artifacts, experiments and exit checks are our choices. Implementation increments revisit Test, Review and Document throughout. The entrant approved the revised product direction on 6 December. Read [decisions](07-risks-and-decisions.md) for the change from printed sheets to ordinary paper. Keep one lifecycle and link each increment to it.

| Stage | Work specific to PaperPilot | Evidence and exit decision |
|---|---|---|
| 1. Understand | Observe a tutor explaining an equation remotely. Compare raw video with placing an answer inside a worksheet. Observe how users choose a source patch and recover a misplaced annotation. Identify setup friction, hand occlusion and privacy concerns. Confirm equipment and deadline. | Record the observed problem, constraints and consent-safe notes. Separate hypotheses from feedback. Agree on the one demonstration that must work. |
| 2. Plan | Specify the capture envelope, paper-to-page transforms, editor history, recovery, trust boundary, interface, test cases and delivery order. | Review this plan and decisions. Approve scope and phase plan at the agreed gates before implementation. |
| 3. Build | Deliver phone-to-board ink and an early PDF placement check first. Improve extraction, recovery and exports in verifiable increments. | Each change links a requirement, test, commit and observed behavior. Keep intermediate failures that teach something. |
| 4. Test | Replay fixed scenes, inject lost frames and stale messages, check rotated exports and paper reuse, then measure real ink on physical hardware. | Record exact commands, versions, fixture hashes, hardware and results. Report misses and unsupported conditions separately. |
| 5. Review | Inspect false marks, missing symbols, session isolation, permission handling and accessible recovery. Have Codex critique specific diffs. Human decides what to accept. | Record findings by severity, fixes, retests and residual risks. No unacknowledged release blocker. |
| 6. Document | Explain setup, four-dot setup, supported writing conditions and PDF limits, data handling, troubleshooting, API, limitations and benchmark method. | A fresh reader can reproduce the demo from the README. Update the evidence index with real links. |
| 7. Ship | Produce a versioned runnable release, sample and recovery instructions. Test from a clean environment. Publish only when authorized. | Check the exact release, links, license notices and fallback. Record rollback to the previous tested release or withdrawal of the first. |
| 8. Automate | Run repeatable unit, protocol, browser and vision regression checks on changes. Keep hardware testing manual and visible. | Link an actual successful run and a demonstrated caught regression. Recheck the release if automation changes shipping behavior. |

## Score-aware evidence strategy

| Points | What a reviewer should be able to inspect |
|---:|---|
| 30 · lifecycle depth | Follow a real issue such as a vanishing decimal point from observation to fix, measurement, release and automated regression. |
| 25 · capability fit | Show how repository guidance, scoped edits, terminal tests, visual inspection and diff review affected a decision. Use additional capabilities only where useful. |
| 20 · model and effort choices | Log the actual available model and effort, why the task warranted them and what changed after verification. Never reconstruct unavailable settings. |
| 15 · working quality | Two-device demo, usable failure recovery, reproducible installation and honest physical measurements. |
| 10 · problem and originality | Compare with a webcam pointed at paper. Show the value of retaining legible marks while a hand covers the page, plus an independently verified annotated PDF. |

Use lighter available settings for bounded copy or fixture edits, standard settings for isolated implementation and higher reasoning for ambiguous geometry, synchronization or threat analysis when warranted. Escalate after a specific failed hypothesis. Record the rationale and observed outcome, without private reasoning transcripts. A setting recommendation is never evidence that it was used.

## Working agreement

Before each approved increment, reread relevant specs and progress. Write the smallest relevant failing test where practical, implement the real path, run checks and inspect the UI. Record any unavailable hardware or skipped check. Update specs and progress. Report successes, failures and next work, then pause for approval. Propose material scope or architectural changes before implementing them. Preserve tests and never weaken assertions to hide regressions.
