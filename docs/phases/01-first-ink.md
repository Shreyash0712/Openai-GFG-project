# P1 · First live ink and a placement proof

**Outcome · 7 December 2026.** The entrant confirmed Android ink on both the board and a PDF. Automatic corner suggestions, hollow markers and relocking after a lost corner were brought forward into P1. Updates still pause during partial coverage. See [trial evidence](../evidence/first-ink.md#physical-retest) and the [revised P2 handoff](02-stable-ink.md). The original plan follows.

Dec 7–10 · 17–23 hours · Understand, Plan, Build, Test, Review, Document

**Goal.** Prove a thin end-to-end path. Four taps on ordinary paper produce visible Android handwriting on the laptop. Reuse that same mask over one answer box in a real local PDF to validate the coordinate model early.

**In.** One room, assisted calibration, one active group, simple reference subtraction, blank board and a single upright PDF placement trial. **Out.** Automatic proposals, durable notebooks, complete editor, general PDF export and hosting.

**Trace.** US-01, US-02, US-03, US-06, US-08. Initial coverage of FR-01 through FR-06, FR-12, FR-15, FR-16, FR-18, FR-19 and NFR-02, NFR-04, NFR-06, NFR-08. Later phases complete acceptance.

**Dependencies.** Approval before code. Read [architecture](../03-architecture.md), [protocol](../04-data-and-api.md), [requirements](../01-requirements.md), [tests](../06-testing.md) and [Android trial](../android-trial.md). Confirm Android model, secure address and a staged worksheet. Start handheld if necessary. Arrange mounted evaluation later.

## Ordered work and checks

1. Observe one real teaching workflow. Record physical constraints, privacy choice and available time. Frame four hand-drawn dots with the ordinary camera preview. No printing.
2. Add only tools needed for the real slice. Pin tested dependencies, ignore private inputs and build outputs, document runtime, installation, environment, startup, single and full checks. Verify a fresh setup.
3. Write orientation and known-point tests. Implement frozen sample selection, ordered tap validation, homography and inset. Show the rectified phone preview. Reject crossed points and stale samples.
4. Add a baseline and single-frame dark ink comparison. Verify one readable new mark, dot suppression and safe rejection of a missing corner on staged input. Retain baseline error measurements.
5. Implement role grants, one-use pairing, HTTPS/WSS, frame limits, one opaque group binding and stop/end. Test unauthorized commands before transmitting real images.
6. Connect consented rear preview, four-tap controls and live mask to a fitted blank laptop board. Label work transient. Inspect a real decimal, arrow orientation and phone stop.
7. Test the shared fit transform with an asymmetric box. Open an original upright worksheet locally via PDF.js, select one destination and render real ink over it. Verify placement at two zoom levels and inspect traffic for accidental PDF transmission.
8. Record actual hardware, support, timing, calibration friction and placement error. Reforecast the remaining schedule. Escalate an unreliable optical result before adding polish.

**Tests to write.** T01 assisted input, T02 claim and consent, T03 alignment, T04 baseline, T09 timing, T10 origin/role/media/privacy, T14 local render and T15 fit. Add a two-client browser smoke and first repeatable check. Mark partial tests clearly.

**Definition of done.** A physical phone sends a real mark to the laptop board and a PDF answer area. No PDF bytes reach the service. Setup and checks are recorded. Handheld evidence is labelled exploratory. A sample alone cannot close this gate.

**Demo.** Draw four dots, pair, tap, write “0.5” on the board, repeat over a worksheet box, zoom and stop.

**Rollback.** End sessions, revoke grants and recover any needed demonstration image first. Withdraw a broken local build or revert isolated changes after review. Preserve measurements and failing fixtures.

Update [progress](../PROGRESS.md) and [evidence](../evidence/README.md). Stop for P2 approval.
