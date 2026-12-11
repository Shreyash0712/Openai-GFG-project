# Phase 4 PDF teaching workflow

**11 December 2026.** The entrant asked Codex to start Phase 4 and deferred the physical verification. The work builds on `c21fbc1` and the local Phase 3 PNG recovery changes. The displayed model and reasoning effort are unknown.

## What changed

- PDF.js opens the source from local bytes, validates the page count and geometry, and renders one current page in a shared worker. The studio keeps a selectable text layer and fixed PDF page identities. IndexedDB keeps the immutable source alongside the notebook, and reopening expands first-page-only notebooks and their undo and redo snapshots.
- The shared answer editor uses unscaled, top-left display units. The source is immutable, so its scale-1 PDF.js viewport can be reconstructed on reopen. Export inverts that viewport to place the full transparent mask in native PDF coordinates including crop offsets, user units and quarter-turn rotation. [PDF.js viewport examples](https://mozilla.github.io/pdf.js/examples/) · [pdf-lib image placement](https://pdf-lib.js.org/docs/api/classes/pdfpage#drawimage)
- Board PDF and annotated PDF export paint the same styled, erased ink as PNG. PDF export asks before using pending or incomplete work. The worksheet itself remains local. Studio rendering omits document actions and interactive controls. Copies remove document startup actions, script and attachment name trees, and supported active links and media.
- Presentation fits the current page and hides titles, pairing, placement outlines and editing. Keyboard exit returns focus to **Present**. At narrow widths, **Show setup** opens the controls and the two PDF page arrows stay on one row.

[Worksheet editor screenshot](p4-worksheet.png) · [Presentation screenshot](p4-presentation.png) · [Narrow layout screenshot](p4-narrow.png)

## Fixtures and checks

Original generated fixtures include four selectable-text pages with nonzero crop origins and quarter-turn rotations, one image-only page, one atypical PDF user unit, known asymmetric marks, attempted external actions, an interactive form, invalid input and a page with unsupported geometry. The two-client lesson derives a rotated and cropped second page from the bundled original practice worksheet. No personal document or physical recording was used. [Fixture generator](../../tests/e2e/worksheet-fixture.ts) · [Worksheet tests](../../tests/e2e/worksheet.spec.ts) · [Two-client lesson](../../tests/e2e/lesson.spec.ts)

The early build exposed a smoke-test ambiguity between the existing **Finish ink** button and the new placement instruction. The instruction now refers to the current answer, and the staged lesson exercises confirmation and durable navigation on the rotated page. A sandbox cache error also interrupted the first Python probe. Verification uses the existing locked environment with the cache directed to the workspace.

Initial inspection of the rotated page found that the invisible selectable text also needed the page rotation. The browser test now drags across the displayed text and compares the selected words. The first narrow screenshot put the page below the expanded setup and split the navigation arrows across rows. The final UI collapses setup and keeps the arrows together.

The production build, 32 pytest cases, five Vitest cases and five Playwright scenarios passed on Windows with Chrome 158.0.8127.108. The last `npm.cmd run check` used `PAPERPILOT_TEST_PORT=18445` after the original port stayed occupied. The standard smoke runner reported each case as passing, then stalled during subprocess shutdown in the sandbox. To verify a clean exit, Codex started the same loopback test service on port 18446, omitted Playwright's built-in server launcher in a temporary config and reran all five scenarios with `node node_modules/playwright/cli.js test --config=tmp/phase4-playwright.config.ts --reporter=list`. The rerun exited successfully. No cases were skipped.

| Check | Observed result |
|---|---|
| T06, T14 and T16 · Local recovery and editing | IndexedDB reopened a worksheet offline in a loaded studio and restored legacy history. The staged TLS lesson used two writing areas, finished before navigating to the next PDF page and restored the corresponding layers after reload. Invalid inputs preserved the current notebook. |
| T07 and T15 · Digital placement and export | The staged answer-box bounds were within 0.013 CSS px at fit and 1.25× fit. A rotated fixture showed no drift after 20 zoom and pan cycles. The downloaded eight-bit transparent marks were verified against asymmetric landmarks in four orientations, including an atypical user unit. Page count, order, selectable source text and the original SHA-256 matched. Export retried after a simulated PNG encoding failure. |
| T07 · Independent PDF render | Poppler 26.11.0 reopened source and output at 144 dpi with crop boxes applied. Maximum normalized landmark error was 0, 0.5, 0.5 and 1 point for 0°, 90°, 180° and 270°. The untouched scan matched pixel for pixel. Poppler warned about fallback display fonts. Visual inspection found the staged marks, text and boxes intact on all five pages. |
| T08 · Browser accessibility and presentation | The test checked keyboard exit and focus restoration, hidden setup and editing controls in presentation, text selection on a rotated page and reflow at 390 CSS px. The narrow worksheet had no serious or critical axe findings. |
| T10 · PDF privacy | The live client sent only opaque capture commands and local asset GETs. The file name, title, text and rendered pages stayed local. The attempted external action produced no request, and the output removed its document startup action and script name entry. |

The PDF worker and font data load only when a worksheet opens. The build reports the larger PDF chunk. The release checks still need a password-protected fixture and the physical and manual accessibility work below.

## Physical review

1. Pair the mounted Android phone, open the bundled two-page worksheet and place ink in two answer boxes. Finish and reuse a clear area on the same paper. Check that each answer stays on its own overlay when editing and erasing.
2. Use a worksheet with a rotated and cropped page. Zoom, pan, revisit, export and reopen separately to compare against the source landmarks. Verify the desktop and Android layouts, keyboard navigation, TalkBack or a Windows screen reader, and actual screen sharing.
3. Record the phone, browser, support and lighting alongside any capture interruptions, placement error and accessibility gaps. The optional [pen hover experiment](../phases/pen-hover.md) still needs labelled tip observations before its accuracy can be assessed.
