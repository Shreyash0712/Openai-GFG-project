# PaperPilot progress

**7 December 2026 · P1 physical milestone met.** The entrant confirmed real phone ink on both the laptop board and a PDF. The [revised P2 plan](phases/02-stable-ink.md) is ready for the next chat. Implementation has yet to start. [Run locally](../README.md) · [Results](evidence/first-ink.md)

**Next chat.** When the entrant asks to begin Phase 2, start with the covered-corner regression in the plan. Verify that exposed writing appears while the marker is still hidden. Keep the existing USB setup, working board and local PDF path. The most recent P1 run passed 20 automated checks. Physical timing and mount conditions remain unmeasured.

[Roadmap and dates](09-roadmap.md) · [Requirements](01-requirements.md) · [Tests](06-testing.md) · [Evidence](evidence/README.md) · [Submission](submission.md)

## Official lifecycle

| Stage | Current state | Next observable result |
|---|---|---|
| Understand | In progress | Observe teaching, confirm Android conditions and arrange fixed support |
| Plan | P2 priorities revised after the physical trial | Begin the covered-corner regression when requested |
| Build | Real Android ink reached board and PDF | Keep updating visible ink during partial occlusion |
| Test | Automated checks and first physical report | Measure interruptions and placement drift |
| Review | Intermittent updates reported | Review tracking changes and reforecast |
| Document | Startup, tests and trial recorded | Add measured device and support conditions |
| Ship | Not started | Reproducible authorized release |
| Automate | Not started | Actual CI results and caught regression |

## Delivery checkpoints

| Increment | Target finish | Status |
|---|---|---|
| [P1 First ink](phases/01-first-ink.md) | Dec 10 | Ready for review, real board and PDF ink confirmed |
| [P2 Continuous handwriting](phases/02-stable-ink.md) | Dec 15 | Plan revised, implementation reserved for the next chat |
| [P3 Editor and recovery](phases/03-page-recovery.md) | Dec 19 | Pending P2 review |
| [P4 PDF and export](phases/04-teaching.md) | Dec 23 | Pending P3 review |
| [P5 Validation](phases/05-validation.md) | Dec 27 | Pending P4 review |
| [P6 Release](phases/06-release.md) | Dec 31 | Pending P5 review |
| Submission | Aim Jan 2, reported deadline Jan 3, 2027 | Not authorized or submitted |

## Current facts and dependencies

- The entrant has a Lava Virat Curve. Confirm browser, support, actual image quality and trusted certificate setup. Label handheld trials exploratory and arrange fixed support for release testing.
- No fixed hours supplied. Reforecast after the first physical result. Use the [decision log](07-risks-and-decisions.md) for scope changes.
- The [first-ink record](evidence/first-ink.md) lists partial coverage. The remaining release tests and physical benchmarks are pending.

## Update discipline

At each checkpoint append a dated entry with the revision, requirement IDs, completed behavior, commands run, results including skips, UI and hardware observations, evidence links, changed decisions, blockers and next approval. Mark each phase pending, active, blocked, ready for review or approved. Record actual approval separately from completion. Never replace a prior failure with an unqualified success.

## Planning checks · 6 December 2026

In the original plan, checked local Markdown link targets, table structure, JSON examples and reciprocal mappings for 29 story and requirement IDs across 13 test groups. Five Mermaid blocks received source-level checks only. No local renderer was available. The [Android trial](android-trial.md) remains unperformed. The entrant authorized combined specification and roadmap preparation only.

## Revision 2 · 6 December 2026

The entrant approved four hand-drawn dots, assisted calibration, whiteboard and local PDF modes, whole-page and regional targeting, group editing and paper reuse. The intended release setup uses a stable mount. The updated roadmap includes an early PDF placement proof. Supersede printed-sheet assumptions and re-evaluate the increased effort after P1. The deadline remains 3 January 2027. No permission to implement or publish is implied.

Revision 2 planning checks cover local links, Markdown table structure, JSON examples and reciprocal mappings for 38 story and requirement IDs across 17 planned test groups. Mermaid source was checked without rendering. Application tests and physical trials remain unrun.

## P1 implementation · 6 December 2026

Working tree based on `8ce18b9`. The entrant asked to start P1, approved a generated worksheet and requested code now with phone testing later. Implemented the transient loop for US-01, US-02, US-03, US-06 and US-08. Clean install and `npm.cmd run check` passed. See [measurements, fixes, limitations and screenshots](evidence/first-ink.md). Teaching observation, privacy preference, available time, device trial and secure network address remain open. Keep Dec 10 provisional until that evidence supports a reforecast. P2 awaits review and approval.

## First phone feedback · 7 December 2026

The entrant requested easier alignment and automatic recovery. Brought the relevant FR-01, FR-04 and FR-06 work forward. The user reported successful USB pairing, rejected hollow circles, unclear capture startup and a lost fourth marker. Updated the detector, removed the separate calibration countdown and clarified the reference step. All 20 checks passed. [Retest details](evidence/first-ink.md#phone-feedback). Repeat on the actual phone before closing P1. Marker-free page detection remains a feasibility idea.

## Physical retest · 7 December 2026

The entrant confirmed the P1 end-to-end path on the revised build. During ordinary writing, hand coverage of a marker paused updates and ink appeared in bursts after recovery. Prioritize this failure in P2 review (FR-04 through FR-06, T03, T04, T09). P2 approval is pending.

## Planning handoff · 7 December 2026

The entrant requested the revised phase plans and reserved P2 implementation for another chat. The plan prioritizes continuous updates, persistent ink, movement compensation, hand and shadow rejection, simpler reference capture, a marker-free experiment and paper reuse. Dedicated tip tracking stays deferred. The original estimates remain provisional pending a measured comparison.
