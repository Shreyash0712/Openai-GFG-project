# Requirements and acceptance contract

[Overview](00-overview.md) · [Verification matrix](06-testing.md)

Revision 2 replaces the earlier printed-sheet contracts while retaining their IDs. FR-15 through FR-19, US-08 through US-10 and NFR-09 extend coverage. All rows are release scope unless explicitly identified as a stretch idea elsewhere. Each story has an observable outcome. FR and NFR rows refine those outcomes. Test IDs point to the verification matrix. A plan or simulated success cannot substitute for a physical acceptance check.

## User stories

| ID | Story | Acceptance | Verification |
|---|---|---|---|
| US-01 | As a first-time tutor I want to set up with ordinary paper. | Draw four dots, pair without an account, consent and show a first mark with a mounted phone. | T01, T02, T12 |
| US-02 | As a writer I need reliable alignment. | Confirm automatic detection or tap four points, check orientation and recover from a bump. | T01, T03, T05 |
| US-03 | As a viewer I want to follow small symbols even while the writer moves. | Confirmed marks remain visible under occlusion and newly revealed symbols meet the measured quality targets. | T04, T09 |
| US-04 | As a presenter I need to pause, change pages and share a clean view. | I can freeze capture, start a second sheet without contamination and share a board without credentials or video. | T05, T06, T08 |
| US-05 | As a student I want a usable lesson copy. | Open the exported board or annotated PDF independently. Original content and annotation positions match the studio. | T07, T14 |
| US-06 | As a writer I need control over recordings and interrupted sessions. | I can stop transmission, distinguish saved from unsaved work, recover acknowledged pages and delete local work. | T02, T06, T10 |
| US-07 | As an evaluator I want a reproducible demonstration. | I can replay a labelled sample, run tests and follow the physical setup guide from a clean release. | T11, T13 |
| US-08 | As a teacher I want to solve questions on an existing PDF. | Open a local worksheet, place ink on a whole page and in one answer box, zoom and revisit it without drift. | T14, T15 |
| US-09 | As a presenter I want to correct my writing. | Change ink appearance, move, resize, erase or delete a group, undo and redo without changing the background. | T16 |
| US-10 | As a writer I want to reuse the sheet. | Put an independent answer on a new target using clear space beside old writing. Earlier marks stay out. | T17 |

## Functional requirements

The laptop website owns editing, undo, redo, page navigation and durable notebook storage under FR-09, FR-10 and FR-17. Treat drawn symbols as handwriting even when they resemble controls. The [pen hover preview](phases/pen-hover.md) is a planned experiment outside the required release checks. Its display cannot trigger actions or supply ink.

| ID | Behavior and acceptance criteria | Test |
|---|---|---|
| FR-01 | Use ordinary flat paper. Show four solid dot placement guidance. Propose the correct convex corner set automatically on at least 9 of 10 clear staged setups, highlight the top edge and require confirmation. Provide ordered four-tap correction with retry, mirrored preview protection and orientation check. No printed template. | T01 |
| FR-02 | Studio creates one room, displays QR and copyable invitation, shows expiry and allows renewal. Exactly one phone can claim the current invitation. Host can disconnect it and reissue. | T02 |
| FR-03 | Explain where frames go before transmission. Camera needs an explicit action. Request rear video only. Denial, absent hardware and insecure origin each provide actionable recovery. Stop releases tracks. | T02, T10 |
| FR-04 | Track the confirmed paper coordinates using visible markers and supporting stationary features. Validate geometry, orientation, sharpness and plausible motion. Lock after three valid aligned observations. Continue updating exposed writing through a covered corner while placement remains reliable. Hold when alignment becomes uncertain. Prevent silent flips and reassignment to handwriting. | T01, T03 |
| FR-05 | Rectify into normalized writing coordinates. Detect persistent new dark blue or black ink relative to a clean reference. Exclude anchor margins and existing marks. Preserve dots and minus signs. | T04, T17 |
| FR-06 | Temporary shadows and hand coverage must never erase committed ink. Gate uncertain regions and reject unstable alignment. Lost registration visibly holds the last board. Reacquire on the same sheet only after confirmation when identity is uncertain. | T04, T05 |
| FR-07 | Render current page at its correct aspect ratio. Presentation mode hides pairing, controls and video, retains a small textual hold indicator and supports keyboard exit. | T08 |
| FR-08 | Either role can pause. Reject in-flight writes after pause, visibly suspend sending and preserve the board. Resume explicitly with fresh alignment. Marks still present on the physical page may appear after resume. Explain this to users. | T05, T06 |
| FR-09 | Maintain a multi-page whiteboard and stable PDF page identities. Finish and save the active group before changing page, destination, source patch or sheet. Confirm the last visible result or mark incomplete. Reject stale input. Revisit any page without moving its annotations. | T06, T15 |
| FR-10 | Atomically save the local source, page references, annotation revisions and edit state. Show saved only after commit. Refresh restores durable work. Reconnect requests current active mask. After server loss preserve older work and start a new interval with a new baseline. | T06, T16 |
| FR-11 | Export an ordered board PDF, a new annotated copy of a supported PDF or one composited page PNG. Preserve source page order, untouched pages and underlying selectable text where present. Never overwrite original. Warn for incomplete or pending work. Check rotated and cropped pages independently. | T07, T14 |
| FR-12 | Host can end the room, revoke access and retain local pages. Confirm before deleting a local notebook, explaining that downloaded files remain. Expiry closes live capture. | T06, T10 |
| FR-13 | Offer a labelled, resettable whiteboard and example PDF replay that exercises the production extraction path with staged writing and a deliberate tracking loss. It cannot affect a real notebook. | T11 |
| FR-14 | Provide reproducible installation, dot placement guide, troubleshooting, license notices, release instructions and an evidence index. Automate deterministic checks with visible failures. | T13 |
| FR-15 | Open an ordinary local PDF using PDF.js. Show page count, navigation, fit, zoom and pan in both modes. Reject unsupported or malformed input with a useful message. PDF bytes, title and rendered pages remain on the laptop. | T10, T14 |
| FR-16 | Select full page or a bounded destination rectangle. Show the mapped footprint and aspect fit. Freeze page, source patch and placement for the capture interval. Store geometry independently of viewport. Support keyboard/numeric placement. | T08, T15 |
| FR-17 | Each interval creates one editable transparent ink group. Finish before editing. Allow selection, move, proportional resize, delete, color and thickness adjustment, and a digital mask eraser. Changes affect only overlay ink. Undo and redo at least the last 20 committed actions per notebook, including after reload. Clear redo after divergent edits. | T16 |
| FR-18 | Let the writer select the entire usable paper or a clear subregion. On each new interval take an aligned hands-clear reference, verify readiness and accumulate only subsequent additions. Recapture on uncertain identity. Explain same-ink overlap and offer a fresh patch or paper. Old physical ink must not restore digitally erased marks. | T05, T17 |
| FR-19 | New whiteboard starts blank. Add and navigate pages, zoom, pan, fit and present using the shared editor. PDF page order stays fixed. First stroke works without any local document import. | T08, T14 |

## Non-functional requirements

| ID | Acceptance criteria | Test |
|---|---|---|
| NFR-01 | On frozen mounted trials, page-macro tolerant precision ≥97%, recall ≥90%, small-symbol survival ≥95%. Report each pen, placement, exclusions and failures. | T04 |
| NFR-02 | Across ≥100 reveal events on declared equipment, physical p95 ≤750 ms. During a 20-minute run queues remain bounded, the UI remains actionable and no session crashes. Report drops, bandwidth and latency distribution. | T09 |
| NFR-03 | In all defined pause, reorder, duplicate, lost-connection and page-change tests, zero cross-page writes or lost locally committed revisions. Explicitly label any unsaved interval. | T05, T06 |
| NFR-04 | Require secure transport outside loopback, role checks, origin validation, bounded payloads and expiring invitations. No raw camera persistence, secrets in logs or third-party analytics. Reject unauthorized actions and malformed media. | T10 |
| NFR-05 | Keyboard-operable studio, named controls, visible focus, status beyond color, reduced motion, accessible alternative to QR, contrast and reflow per design. No critical or serious automated accessibility findings on primary screens. Manual checks also required. | T08 |
| NFR-06 | Verify mounted capture on a named Android phone/browser and studio on a named laptop/browser. Test narrow and wide layouts. Record handheld performance separately as exploratory. | T08, T09 |
| NFR-07 | At least 4 of 5 new users draw dots, pair and achieve first ink within 180 seconds with mounted equipment ready and no coaching. Time preparation separately. Also observe PDF placement and export. | T12 |
| NFR-08 | A clean checkout of the release can run pinned checks and the sample from documented instructions. Public material contains only publishable fixtures and redacted logs. | T11, T13 |
| NFR-09 | Registered digital landmarks remain within 2 CSS px at 100% and 1 PDF point after export on supported rotation, crop and zoom fixtures. Verify no accumulated drift over 20 view cycles. | T07, T15 |

A failed target stays visible. If equipment, time or results require changing a target, record the evidence, proposed replacement and approval in the decision log before changing scope.
