# P5 · Validate the product and prepare a reproducible replay

Dec 24–27 · 16–22 hours · Test, Review, Document, targeted Build fixes

**Goal.** Establish what actually works and give reviewers a repeatable demonstration. **In.** Staged replay, independent physical benchmarks, user trials, security and accessibility review. **Out.** Feature expansion and tuning on the final evaluation data.

**Trace.** US-01 through US-10. FR-13 plus regression of FR-01 through FR-12 and FR-15 through FR-19. NFR-01 through NFR-09, with final packaging in P6.

**Dependencies.** P4 approval, frozen evaluation corpus, staged sample rights, mounted Android hardware, independent timing method and participants arranged earlier. Read [verification](../06-testing.md), [risk register](../07-risks-and-decisions.md), [UI](../05-frontend.md) and [evidence rules](../evidence/README.md).

## Ordered work and checks

1. Select a publishable sequence separate from the holdout. Record source, license, expected transitions and digest. Ensure it contains an intentional loss of tracking and recovery, four-dot setup and paper reuse. Include an original cropped and rotated worksheet with known placement landmarks.
2. Send fixture frames through the same backend processing path in an isolated replay room. Add step, play, pause and reset. Prove reset discards stale input and rejects real camera claims.
3. Build visibly labelled side-by-side replay on both board and PDF and physical setup instructions. Verify no sample notebook appears in real history. Inspect narrow and wide views.
4. Freeze the candidate revision. Run T03, T04, T09 and T15 on mounted physical data and independent PDF fixtures. Repeat the [P2 covered-corner demo](02-stable-ink.md#acceptance-and-evidence). Measure visible writing delays while the corner is still hidden, false additions, drift and recovery after genuine tracking loss. Report exploratory handheld runs separately. Compare against baseline. Collect jitter, misses, latency, load and heat observations. Keep physical and replay metrics separate. Report marker-free results separately if the experiment proceeds.
5. Run T12 with consent and anonymous session codes. Measure time to first readable mark, compare symbol accuracy and observe assisted taps, region selection, editing, paper reuse, page recovery and independent export. Report the actual denominator. Do not invent unavailable participants.
6. Review protocol, privacy, accessibility and page integrity against T02, T05–T08 and T10, plus T14–T17. Record findings, severity and dispositions. Reproduce defects with regression tests before fixes.
7. Rerun affected suites after fixes. If holdout knowledge influenced tuning, acquire a fresh holdout. Produce a results report with equipment, commands, metrics, uncertainty, failure examples and limitations. Update troubleshooting.

**Tests to write.** T11 replay parity and isolation, adversarial T10 cases, T12 trial protocol and a regression for each fixed defect. Run T01–T12 and T14–T17 as applicable. A labelled simulated result never closes a hardware gate.

**Definition of done.** Real and replay paths are independently demonstrated. All measured targets have outcomes or explicit gaps. No unresolved corruption or authorization defect. Obtain decisions on release-impacting misses. Keep failed targets visible.

**Demo.** Step through an occlusion and recovery. Compare the recorded benchmark with a real page. Explain one defect, fix and regression.

**Rollback.** Disable a faulty replay, preserve real lessons, revert regressions to the previous evaluated build and repeat verification. Keep historical reports tied to their revisions.

Update [progress](../PROGRESS.md) and [evidence](../evidence/README.md). Stop for P6 approval.
