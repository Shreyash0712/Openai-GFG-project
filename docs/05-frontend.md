# Frontend design | Keep the paper in view

[Flows](02-user-flows.md) · [API](04-data-and-api.md)

The teacher's attention belongs on the physical sheet. Design the phone for quick glances and the laptop for legibility from the back of a room. Keep the presentation surface white. Put diagnostics and technical detail behind a disclosure.

## Sitemap and screens

| Route | Layout and components | Primary action and recovery |
|---|---|---|
| / | New whiteboard and Open PDF, setup guide, sample and local notebooks | Explain four dots, secure mount, camera destination and local storage before pairing. |
| /studio/:room | Document title, page strip, main page, editable overlay, toolbar, status and pairing drawer | Pair, start or finish a group, place, edit, present or export. Keep invitation private. |
| /join | Scrub invitation, request rear video, show preview, numbered dots, source inset and capture state | Confirm, correct, recalibrate, pause or stop. Large visible sending indicator. |
| /notebooks/:id | Same editor without a camera. Show durable pages and incomplete badges. | Edit, export, connect a new room or confirm local deletion. |
| Presentation within studio | Full visible page, current ink and unobtrusive hold status | Hide controls, handles, titles and camera. Escape or accessible exit restores focus. |
| /sample | Persistent Replay label, staged input and actual output over board or sample worksheet | Play, pause, step, reset and open physical instructions. No real notebook writes. |

Missing route returns home. Missing credentials offer local recovery or pairing.

## Laptop interaction

Use page thumbnails on the left, white page in the center and contextual tools above. Put page number, zoom, capture and save status in the footer. Distinguish the digital destination outline from a small diagram of the physical source bounds. Raw preview stays on the phone.

- **Open.** Validate PDF before replacing the view. Explain the local working copy. Render PDF text and page layers below transparent ink. Offer page number entry, previous and next. Add page only for boards.
- **Place.** Default to whole page. Select area supports drag, keyboard and numeric bounds. Show the fitted footprint. Confirm page, box and source before starting. Lock the binding while live. Zoom, fit and pan change only the viewport. Switching targets prompts Finish and switch or Stay.
- **Write.** Start the interval from the laptop. Show “Lift your hand” during automatic reference capture, then “Ready — write now”. Offer manual review or recapture if uncertain. Keep visible ink flowing during reliable partial tracking. Reserve a hold warning for lost alignment. Use laptop controls for pauses, resumes and finishes. Marks present before Ready are excluded. Marks made in a short pause may appear on resume.
- **Edit.** Finish and save first. Each interval becomes one selectable group with move, proportional resize handles, delete, color palette and weight preview. Eraser masks only selected ink. Offer a keyboard-positioned erase rectangle. Undo and redo name the affected action. New groups use fresh references. Digital edits cannot clear paper.
- **Present.** Share only the presentation window via the usual call. Keep pairing closed.
- **Export.** List pages and incomplete groups. Offer a new annotated PDF or board PDF and current page PNG. Explain that further group editing requires the notebook. Covering PDF text cannot securely redact it. Prevent duplicate export while generating.

## Phone calibration

Illustrate four filled dots with clear margins. Label 1–4 clockwise from the writer's upper left and show the top edge. Correct display mirroring, rotation and letterboxing before applying taps. Allow point adjustment, magnification, numeric positions, orientation correction and retake. Reject crossing or tiny selections with a specific hint. Show rectified preview and optional aspect correction. Use a stable overhead support for normal sessions.

Default to the whole inset. For reuse select a clear patch. Show reference and Ready state. Name missing dots. During hold show recovery guidance. On hide or stop release tracks and require explicit resume.

## State and recovery

Use typed reducers. Keep images outside high-frequency React state. The service owns calibration, reference, epoch and raw revision. Phone owns preview, consent and sample selection. Studio owns document, target, viewport, edits and durable state. Disable invalid transitions while awaiting acknowledgement. Never show Saved on a transport receipt.

| Surface | Loading | Empty | Failure or hold |
|---|---|---|---|
| Pairing | Creating invitation | Waiting for phone | Renew expired link or revoke wrong device |
| Camera | Starting preview | Draw four dots | Permission help, correct taps or retake |
| Reference | Waiting for clear view | Choose patch | Lift hand or change paper |
| Board | Restoring revision | Ready for first mark | Retain ink, label hold, retry or finish incomplete |
| PDF | Opening locally | Choose file | Explain unsupported input and preserve notebook |
| Editor | Saving edit | Select a group | Explain disabled history or retry save |
| Library | Reading storage | No notebooks | Explain quota, emergency PNG and cleared data |
| Export | Preparing pages | Nothing selected | Retry or page PNG, preserve local layers |
| Sample | Loading sequence | Ready to play | Service retry |

## Design tokens

| Token | Proposed value and use |
|---|---|
| Paper / surrounding surface | #FFFFFF / #F3F5F8 |
| Main text / secondary text | #132238 / #42546A |
| Ink / primary action | #142C68 / #174FBB with white text |
| Success / hold / error | #126443 / #814500 / #A42132 on white, always paired with icon and text |
| Focus | 3 px #174FBB outline, 2 px white separation |
| Typography | Local system sans, 16 px body at 1.5 line height, 20 and 28 px headings, tabular digits for timers |
| Spacing / radius | 4, 8, 12, 16, 24, 32 px scale. Controls 8 px radius. Paper square. |
| Motion | 120 ms control transitions. Never animate ink position. Disable optional movement with reduced motion. |

## Responsive and accessible behavior

At 320–599 CSS px stack content, collapse the page rail into a drawer and keep camera actions reachable above safe-area insets. At 600–1023 use a collapsible rail and larger preview. At 1024+ center the board with a 224 px rail. Test landscape, orientation changes, browser zoom and long status text. Presentation mode uses all available space without stretching the page.

Target [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/) for controls and navigation. Use semantic buttons, headings and landmarks. Provide 44 px minimum touch targets, 4.5:1 ordinary text contrast and 3:1 large text and control boundaries. Keep focus visible. Trap and restore focus correctly in dialogs. Keyboard access includes import, calibration correction, copy link, pairing renewal, pause, page transitions, exports and exit. Announce meaningful state changes in a polite live region, errors assertively when action is needed. Never announce every frame. Test Android TalkBack and Windows keyboard plus a screen reader.

Keep a keyboard-accessible group list with page, bounds and style labels. Provide non-drag alternatives for placement, moving, scaling and erasing. Preserve PDF text navigation where available. Give the canvas a page label, capture status and accessible navigation. Handwriting remains image content. The MVP cannot make written mathematics screen-reader readable. Explain that limitation and encourage verbal descriptions. Avoid claiming full accessibility based on automated results.
