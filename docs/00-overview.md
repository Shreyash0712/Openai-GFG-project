# PaperPilot | Write on paper, teach on a whiteboard or PDF

[Plan index](../README.md) · [Requirements](01-requirements.md) · [Validation](06-testing.md)

## Product decision · approved direction

A learner should be able to watch a tutor solve a problem **inside the original worksheet** while the tutor writes on ordinary blank paper. The phone acts as an input device. The laptop owns the document, placement and editing. Teachers can share the presentation window through their usual call. Viewers need no account.

The same setup serves students solving practice papers, developers sketching algorithms and presenters annotating diagrams. A raw document camera shows a hand and desk, and a scan takes an extra step after class. Test whether live placement, persistent ink and an immediate export make explanations easier to follow.

## A first lesson

1. Place plain flat paper under a securely mounted Android phone. Draw four solid dots near the corners of an approximately rectangular area. Use an ordinary contrasting pen. No printing or special stationery.
2. Open the laptop studio. Choose **New whiteboard** or **Open PDF**. Pair the phone using an invitation QR or link. The QR is only for pairing.
3. Allow camera processing after checking the service destination. Confirm the detected corners and top edge. If uncertain, tap the four dots in order on a frozen preview. Verify the mapped area. Once aligned, leave the phone mounted.
4. Select a whole page or draw a destination box, for example the answer space below question 2. Choose an unused writing area on the sheet. Lift the hand and set a baseline so existing marks stay out of this annotation.
5. Write “0.5 + 0.5 = 1”. Ink appears as it becomes visible. Cover a term and check that confirmed writing remains. Move or resize the finished answer. Undo an edit. Zoom and revisit the page.
6. Select another question and a clear patch on the same sheet. Start a new annotation. Export a copy and open it in a separate viewer.

## What ships

| Capability | Release behavior |
|---|---|
| Paper input | Automatic four-dot proposal plus assisted four-tap calibration, orientation confirmation, tracking through small bumps, safe holds and explicit recalibration. A stable mount or equivalent fixed support is the normal setup. Handheld trials help development. |
| Whiteboard | Multiple blank pages, zoom and pan, live marks, presentation mode and local recovery. |
| PDF | Open supported local PDFs, navigate pages, annotate the whole visible page or a selected region. Keep placement through zoom, pan, page changes and export. |
| Editing | Group captured marks by writing interval. Select, reposition, resize, delete, digitally erase, recolor, adjust weight and undo or redo edits. Never alter underlying PDF content. |
| Paper reuse | Capture a clean reference for each interval, including any older marks. Only newly visible ink enters the current group. Choose a blank area or change paper if space runs out. |
| Delivery | Local notebooks, annotated PDF copy and page PNG, labelled sample, setup guide, measured results and a runnable release. |

Whole-page and region placement, camera stability and both document modes are essential. Editing and paper reuse are high-priority planned work with tests. Propose any reduction before changing scope. See the [roadmap](09-roadmap.md).

## Boundaries

The laptop application runs in the browser. Opening a PDF imports a local working copy into browser storage. Its pages are the digital background. InkLift would recover annotations from a physical print of that PDF, a separate deferred workflow. No global drawing over unrelated desktop windows, cloud collaboration or physical button gestures in this release.

An annotation is a transparent image group with editable placement and styling in PaperPilot. Export incorporates it into page content. New writing hidden beneath a hand appears after reveal. Same-color overwriting can be indistinguishable from old ink. A digital edit cannot erase paper. Undo, redo, notebook storage and recovery belong to the laptop website.

The planned [pen hover experiment](phases/pen-hover.md) previews the estimated landing point on the board or PDF. The cursor is temporary. Pressure, exact contact detection, vector stroke timing, OCR and standardized editable PDF comments remain outside scope. Automatic paper-edge calibration is optional.

## Success measures to validate

| Measure | Target and decision |
|---|---|
| Setup | At least 4 of 5 new users reach first ink within 180 seconds with mounted phone and service ready. Include dot drawing and assisted fallback. Report mounting time separately. |
| Capture quality | Held-out mounted scenes average tolerant precision ≥97%, recall ≥90% and small-symbol survival ≥95%. Publish blue and black pen results separately. |
| Delay | Physical reveal to visible annotation p95 ≤750 ms on named hardware. Include misses. |
| Placement | Reference overlay landmarks stay within 2 CSS px at 100% view and 1 PDF point in independent export checks. Zoom, page revisits and rotations cannot move saved geometry. |
| Reuse and recovery | No old ink imported on unchanged baseline fixtures, no stale cross-target writes, no lost durable edits. Explicitly flag unsaved work. |
| Teaching outcome | Users complete one board explanation and place two answers on different PDF pages, then export. Compare symbol reading against raw camera and record failures, assistance and preferences. |

These are proposed thresholds. See [test methods](06-testing.md). No results have been collected. Target submission is 3 January 2027 per entrant.

## Discovery still needed

Observe two tutors or students using a real worksheet. Check whether dot placement, mapping a blank sheet to a screen and mounting interrupt teaching. Ask which export they need and whether a trusted service processing camera frames is acceptable. Record anonymous findings with consent. The builder currently lacks a stand. Use handheld or helper trials to begin and arrange fixed support for release validation.
