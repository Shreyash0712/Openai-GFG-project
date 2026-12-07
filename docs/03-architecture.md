# Architecture and stack decision

[Index](../README.md) · [Protocol](04-data-and-api.md) · [Decisions](07-risks-and-decisions.md)

## Design constraints

One solo builder, Android capture, Windows laptop studio, stable overhead support for normal use, submission on 3 January 2027. Handle small bumps and use handheld trials during development. Use a single deployable service and one shared web client. The first experiment must prove that a real phone can deliver a readable small mark. The design remains subject to approval and measurement.

## Selected stack

| Layer | Choice | Why it fits this release |
|---|---|---|
| Camera and studio | TypeScript, React, Vite, semantic HTML and CSS, browser Canvas 2D | One client has two device layouts. React owns low-frequency controls. Canvas paints bitmap revisions outside the component render loop. No native store installation. |
| Acquisition | Android Chrome rear camera via getUserMedia, inline video, canvas JPEG sampling | Preview and positioning on the phone. Explicit permission, controllable frame size and no microphone. Feature-detect capabilities. |
| Transport | Same-origin HTTPS and WSS, JSON control and binary image envelopes | Pairing, feedback and snapshots share one service. Dropping stale images is simpler than buffering a media stream. |
| Service | Python 3.12, FastAPI, Pydantic, Uvicorn, one process | Typed protocol, async I/O and direct access to native image processing. One process keeps room ownership unambiguous. |
| Vision | OpenCV 4.x headless and NumPy | Blob detection, local dot tracking, projective transforms, color masks and morphology on laptop or server CPU. Select exactly one OpenCV wheel after verifying Windows installation. |
| Pairing | Locally generated invitation QR and copyable link | No external encoder, printed target or special hardware. |
| Editor | Canvas 2D overlay, immutable group transforms and reversible commands | The same placement and editing operations work over blank and PDF pages. |
| Local PDF | Bundled PDF.js worker and text layer for display, pdf-lib for writing copies | Zoom-aware PDF coordinates and transparent overlays with original page content retained. Keep bytes off the server. |
| Persistence | IndexedDB transactions, immutable source Blob, group masks, transform and edit journal | Durable browser-local work with no permanent service database. |
| Verification | pytest, NumPy fixtures, HTTP/WebSocket integration tests, Vitest, Testing Library, Playwright, axe-core, PDF raster checks | Deterministic failures plus manual Android, screen reader and independent PDF viewer checks. |
| Delivery | Node.js 22.18+ on the 22 LTS line with npm, Python virtual environment, pinned dependencies, GitHub Actions, single HTTPS reverse proxy such as Caddy | Windows-friendly build. Serve compiled assets and API together. Use a supported patched runtime on release and record exact tested versions. |

These are planning choices, not installed versions. Verify compatibility and commit reproducible dependency locks in the first implementation phase. No paid model, streaming AI service or GPU is required for ink extraction. Codex is the engineering tool. A native Android app adds a second delivery pipeline. Browser-only vision keeps pixels on-device but introduces variable mobile compute and marker build support. Revisit only if privacy or measured latency warrants a change.

## System boundary

```mermaid
flowchart LR
  paper[Paper with four dots] --> phone[Android camera and preview]
  phone -->|Bounded JPEG over WSS| room[Single room coordinator]
  room -->|Newest frame| worker[OpenCV worker]
  worker -->|Quality and canonical ink| room
  room -->|Positioning status| phone
  room -->|Transparent mask revisions| studio[Desktop studio]
  studio -->|Page controls and save acknowledgements| room
  pdf[Local PDF or blank page] --> studio
  studio --> store[Local IndexedDB]
  store --> exportFile[Local PNG or PDF]
  sample[Staged replay] --> worker
```

Serve client, API and WebSocket on one origin. Keep room state in RAM with a per-room serialized control path. Vision runs in a bounded worker executor off the event loop, one active job and at most one replaceable pending frame per room. A worker produces a candidate. Only the coordinator may merge it after rechecking role, page, epoch, sequence and capture state. Do not let cancelled work mutate a live mask.

## Paper, tracking and new ink

1. **Draw and identify.** Start with four filled dark circles roughly 5–8 mm across, inset from the edges of unruled white paper. Leave a clear ring around each. These sizes are trial guidance. Threshold locally and rank connected components by area, compactness, relative size, spacing and convex layout. Favor four widely separated candidates. Never trust shape alone. Confirm ordered centers and the physical top edge. Let the user tap a frozen phone image if ambiguous. Reject crossed, near-collinear or tiny selections. Exclude a visible inset around the anchors from capture.
2. **Acquire.** Prefer the rear camera near 1080 × 1440, sample around 5 fps at JPEG quality 0.8 initially. Use actual upright frame dimensions. Match touch coordinates to unmirrored video pixels after letterboxing. Display preview locally. Send consented images over WSS. Measure visible stroke width before lowering resolution.
3. **Register.** Track each selected center in a neighborhood of its predicted position using local contours and temporal motion. Fit a four-point homography from ordered centers to a fixed rectangle. Default width 1000 canonical pixels. Estimate height once from averaged opposing edge lengths in the initial near-overhead view, clamp aspect to a supported interval of 0.5–2 and let the user correct the aspect preview. Freeze dimensions until recalibration. Unknown hand-drawn geometry cannot give exact physical scale. Never infer identity after an unexplained rotation.
4. **Validate continuously.** Lock after three valid observations. Check orientation, motion, blur and independent landmarks. During partial occlusion, use visible anchors and stationary paper features to verify or update the mapping. Bound reuse of the last transform by time and measured drift. Keep accepting visible ink while alignment is reliable. Hold on uncertainty, preserve committed marks and clear pending candidates. Relock on continuous identity. After ambiguous loss, close the group, confirm orientation and set a fresh reference. Test handheld separately. The [P2 plan](phases/02-stable-ink.md) includes an optional page-edge experiment.
5. **Baseline.** Use the whole inset or choose a clear source patch. After the host starts a group, automatically capture a short stable hands-clear reference in registered coordinates. Show its boundaries and readiness. Offer correction or recapture when uncertain. Keep only a normalized grayscale/color reference and old-ink mask transiently in RAM. Record an opaque baseline ID. Reject movement during reference collection. Starting a new group always refreshes the reference, even on the same sheet.
6. **Extract.** Normalize local paper brightness. Combine dark neutral and blue chroma evidence. Compare against the registered reference with small spatial tolerance for old edges. Gate moving hands, shadows and unstable regions. Tentatively require two of three aligned observations. Preserve small components such as decimals. Never learn accepted additions into the initial reference while writing. Suppress anchors and everything outside the source patch. A same-color line directly over an existing line may be invisible. Tell the user to choose clear space.
7. **Commit.** Accumulate only visible supported additions in an alpha mask for the current group. No invented stroke ordering. Emit lossless full mask revisions on change. Replace unsent old snapshots. Freeze before editing. Recheck room, socket, epoch, calibration, group, reference and sequence after worker completion. Retain final snapshot until saved or explicitly abandoned. Release reference buffers at finalization, expiry or end.

## Placement is independent of the viewport

Keep four spaces distinct. Phone pixels map through the homography into normalized paper coordinates. The selected source rectangle is cropped and mapped into a destination in **page coordinates**. The viewport then maps page coordinates to display pixels. Device pixel ratio affects rendering only. Zoom and pan never change stored placement.

For source dimensions w,h and destination W,H, fit uniformly using min(W/w,H/h) and center the result. Display the actual footprint, including unused margins. Example: a 400 × 200 source in a 180 × 120 answer box occupies 180 × 90 with 15 units above and below. Store the full patch origin even if only a small part contains ink. Trimming to the nonempty bounding box without its offset would make handwriting jump as the writer adds marks.

Use a fixed logical page for the whiteboard, initially 900 × 1200 units. For a PDF, keep the imported page identity and its visible crop, rotation and unit scale. Convert pointer selections to PDF user space through the inverse PDF.js viewport transform. Keep the full affine placement including orientation. Express all edit transforms in the same page space. Reproject from that authoritative matrix after every view change. Export with that matrix in PDF coordinates, honoring the lower-left origin, crop offset and existing rotation exactly once. Test all quarter turns. Avoid accumulating rounded display coordinates.

## Local editor and exports

- Each Start to Finish interval yields one group. The studio can move, resize proportionally, recolor, adjust apparent width, erase areas or delete finished groups. Store the unmodified alpha, style, transform and an independent erase mask in group-local coordinates. Apply bounded dilation or thinning to the source for thickness, then subtract erased areas, tint and composite. Thin strokes may disappear at extremes. Preview before committing. Digital edits never alter the physical reference.
- Store immutable blobs by ID and lightweight reversible commands. One drag or erase gesture equals one undo. Keep at least 20 actions including capturing a group. Undo/redo affects the local editor only. A fresh edit clears redo. Persist page, operation, revision and history cursor transactionally. No background snapshot may replace a completed group.
- Start with ordinary static, unencrypted PDFs up to a proposed 25 MiB and 100 pages. Validate type, page geometry and render budgets. Reject encrypted, signed, dynamic form or unsupported content when detected. State that interactive documents and signatures are outside support. Disable script execution, external fetching, attachments and automatic link actions. Bundle worker, fonts and supporting assets locally. Render visible pages on demand, cancel stale tasks and cap cached bitmaps.
- Export by loading a separate copy of the original bytes and embedding transparent overlays on affected pages. Preserve underlying content, selectable text, original order and untouched pages. This output contains baked-in marks. Editable groups stay in the notebook. A whiteboard PDF uses one new page per board page. PNG composites the selected visible page and ink at a bounded resolution. Never flatten the source PDF merely to simplify positioning. Warn if export is unsupported and offer PNG.
- Captured frames reach the service. Original document bytes, titles, rendered pages, destinations and editing history stay on the laptop. Pairing sends neither the PDF nor its filename. The user can export after ending the room.

## Deployment and privacy

Primary release is a reproducible single-service build with an HTTPS URL accessible to both devices. For a hosted instance use a trusted domain, TLS, a WebSocket-capable proxy, no body logging or caching and a stated operator. A self-hosted laptop can serve the same build on a trusted network with a certificate the phone trusts. A phone opening an ordinary LAN HTTP address cannot rely on camera access. Laptop localhost refers to the laptop only. Test the exact setup early. Avoid instructing users to dismiss TLS warnings. A public sample and runnable package are sufficient if paid hosting is impractical. Any deployment or public sharing needs authorization.

Camera frames leave the phone during capture. TLS protects transit. The service operator can process the pixels. Never market this as end-to-end encrypted or entirely on-device. Use staged writing for public demos, crop the scene physically, exclude bystanders, disable third-party scripts, media logging and crash dumps containing frames. Reject over-capacity rooms rather than queueing unbounded data. Initial target is one active physical lesson per small instance. Benchmark before raising the cap. Replay uses isolated state and can run alone.

Proposed settings from the future release root include PUBLIC_ORIGIN (example https://paper.example.org), MAX_LIVE_ROOMS (1), ROOM_IDLE_SECONDS (900), ROOM_MAX_SECONDS (7200). Configure certificates through the chosen proxy. Keep credentials outside version control. Exact install, startup and verification commands belong in the README when the toolchain exists.

## Planned tree, created only when used

| Location | Responsibility |
|---|---|
| web/src/main.tsx | Route selection and common shell |
| web/src/capture, studio, replay | Phone controls, laptop board and labelled demonstration |
| web/src/protocol, storage, export | Message guards, browser transactions and downloads |
| service/app/main.py | HTTP, WebSocket and static application entry |
| service/app/rooms, vision | Role checks, capture intervals, registration, reference subtraction and quality gates |
| web/src/editor, web/src/pdf | Page transforms, group history, local PDF.js worker and export adapters |
| shared/protocol | Versioned message schemas and cross-language examples |
| assets/sample | Original worksheet, staged writing and dot calibration examples with provenance |
| tests/vision, tests/integration, tests/e2e, tests/fixtures | Labels, transport, real-browser and replay tests. UI unit tests beside components. |
| docs, docs/phases, docs/evidence | Approved contracts, increments and evidence |
| .github/workflows | Repeatable automation when implemented |

## Primary technical references

[Camera permission and secure contexts](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia) · [WebSocket buffering](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket) · [PDF.js viewports](https://mozilla.github.io/pdf.js/examples/) · [PDF page boxes and drawing](https://pdf-lib.js.org/docs/api/classes/pdfpage) · [projective transforms](https://docs.opencv.org/4.x/da/d54/group__imgproc__transform.html) · [FastAPI WebSockets](https://fastapi.tiangolo.com/advanced/websockets/) · [IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API) · [PDF export](https://pdf-lib.js.org/) · [HTTPS trust](https://caddyserver.com/docs/automatic-https) · [Vite](https://vite.dev/guide/).
