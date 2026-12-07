# PaperPilot · Codex Evidence Pack

**P1 physical milestone met.** The [phone retest](first-ink.md#physical-retest) confirmed ink on both surfaces and exposed interruptions during hand coverage. The [revised P2 plan](../phases/02-stable-ink.md) defines the next comparison. See the [lifecycle](../08-lifecycle.md) and [progress](../PROGRESS.md).

| Stage | Evidence available now | Still needed |
|---|---|---|
| Understand | [Selected problem and assumptions](../00-overview.md), [constraints](../07-risks-and-decisions.md) | Direct user observation, mounted baseline and placement trial |
| Plan | [Requirements](../01-requirements.md), [flows](../02-user-flows.md), [architecture](../03-architecture.md), [test design](../06-testing.md) | Review after physical trial |
| Build | [Local first ink](first-ink.md) | Physical demo and revision link |
| Test | [Synthetic checks](first-ink.md) | Physical trials and benchmark report |
| Review | [First fixes](first-ink.md) | Entrant review |
| Document | [Setup and limitations](../../README.md) | Physical trial notes |
| Ship | Pending | Release URL, version, clean-install report |
| Automate | Pending | Workflow definition and actual regression run links |

## Original planning record

The entrant selected live paper capture and deferred InkLift. On 6 December the entrant replaced printed calibration sheets with four hand-drawn dots, confirmed a stable mount for normal use and added local PDF annotation. Codex revised the plan, checked OpenCV four-point mapping, PDF.js viewport documentation and pdf-lib page handling, and traced new editing and export requirements to tests. These are design decisions awaiting implementation. Codex consulted organizer material and primary browser and vision documentation, inspected the existing repository and drafted Markdown specifications. This record covers planning only. Exact model and effort settings for this work are unverified. No performance or user results are claimed.

## How to record a real session

Append a short entry when meaningful work happens. Record date and lifecycle stage, requirement and test IDs, problem, actual model and effort as displayed or unknown, capability used and why, a sanitized prompt excerpt or summary, observed output, human correction, command and outcome, and a stable commit or artifact link. For a failed approach explain the symptom and the evidence behind the next decision. Distinguish manual work from Codex work.

For measurements include fixture version, split, device, browser, mount, dot detection or assisted selection, lighting, pen, document geometry, network, sample size, units, failures and raw aggregate data. For visual changes include before and after views using staged writing. Never publish real camera feeds without explicit permission, live pairing codes, personal identifiers, credentials, private chat logs or hidden reasoning.

Before submission, replace pending entries with actual results or candid limitations. Check links as a signed-out reader. Pin reports to the submitted revision. Keep the pack readable without local paths.
