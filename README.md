# PaperPilot

**Built by [Shreyash0712](https://github.com/Shreyash0712) with OpenAI Codex** for the GeeksforGeeks Build with Codex challenge.

Write on ordinary paper and see your ink appear on a laptop whiteboard or directly over a local PDF. Draw four solid dots, mount the phone above the sheet, pair it once and confirm the writing area. No printer, special pen or tablet is required.

**[How I built PaperPilot with OpenAI Codex](docs/evidence/README.md)** · [Android trial](docs/evidence/stable-ink.md) · [Editor and recovery](docs/evidence/notebooks.md) · [Automated checks](https://github.com/Shreyash0712/Openai-GFG-project/actions/workflows/check.yml)

The entrant confirmed Android capture through a covered corner. The studio supports editable answers, multiple whiteboard and PDF pages, local autosave, undo, redo, presentation mode and PDF and PNG downloads. Physical review of the editor and PDF export workflow remains open.

![PaperPilot editing a captured answer on a two-page whiteboard](docs/evidence/p3-editor.png)

## Run locally

Use PowerShell in the repository root for every command below. Install Node.js 22.18+ on the 22 line, npm, uv and Python 3.12 (uv can provision Python). The browser test uses installed Google Chrome. The lockfiles pin dependencies. The project npm configuration works around an npm 10 optional peer resolution failure.

```powershell
uv sync --locked
npm.cmd ci
npm.cmd run build
npm.cmd start
```

Open [the studio](http://127.0.0.1:8000) on the laptop. This default needs no environment variables and works for local inspection. Rebuild after client changes. Stop the service with Ctrl+C.

### Connect a physical phone

**USB trial.** With Android USB debugging connected, open `chrome://inspect/#devices` in laptop Chrome. Enable port forwarding from phone port `8000` to `127.0.0.1:8000`. Keep the cable connected and open the exact laptop address above. Scan the invitation in Android Chrome. [Chrome USB instructions](https://developer.chrome.com/docs/devtools/remote-debugging/local-server)

**Wi-Fi trial.** Both devices must open the same address. Use a certificate valid for the laptop address and trusted by both browsers. Replace these example values with your reachable address and PEM files. Keep the private key outside shared folders.

```powershell
$env:PUBLIC_ORIGIN = 'https://paper.example.org:8443'
$env:TLS_CERT = 'C:\certs\paper-chain.pem'
$env:TLS_KEY = 'C:\certs\paper-key.pem'
npm.cmd start
```

The launcher serves HTTPS and secure WebSockets on that port, binding all interfaces for a network address. Use a trusted private network. Anyone able to reach the service can try to create the single room. Open the configured address on the laptop before pairing. A static web deployment alone cannot run the Python room and vision service.

1. Draw four dots or small circles roughly 5–8 mm across in a broad rectangle on blank paper. Keep the phone above the sheet. An upward arrow inside the rectangle can help you verify orientation.
2. Choose **Pair phone** and scan the private QR or copy the link. Each invitation works once for two minutes. Check the destination on the phone and allow camera processing.
3. **Freeze view** sends one image. Check the numbered corners. Tap a marker to adjust the nearest number or use **Tap all four** to start from the writer's top left and go clockwise. Choose **Check alignment**, then **Confirm orientation**. You can adjust corners on the same photo. The photo stays in service memory until confirmation, retake, disconnect or room expiry.
4. Lift your hand and click **Start ink** under **Phone camera** on the laptop. Keep all four dots visible while the camera compares three aligned views of the paper. Wait for **Write now**, then write a new decimal and arrow inside the clear area on the phone. Lift your hand and check the result before choosing **Finish ink**.
5. Open the [practice worksheet](assets/sample/decimals.pdf), choose **Select area** and drag inside question 2. Alternatively enter x 44, y 508, width 512 and height 192 in **Area coordinates**. Repeat step 4 on clear paper and zoom. The dashed box is the destination and the solid outline fits the entire writable inset.
6. To reuse paper, finish the current answer. Under **Paper to capture**, choose the full inset or a clear half. Choose the destination separately under **Ink placement**. Start again for a fresh reference. Avoid writing over old strokes because overlapping pixels can disappear.
7. If one dot disappears, three consistent dots can keep capture going for up to eight seconds. If placement becomes uncertain, show all four dots on the same sheet and hold still. Three good observations allow recovery. After prolonged loss or ambiguous movement, confirm the same sheet and orientation only if both still match. For a different sheet or orientation, finish and use **Retake**. To replace a bad reference, finish and start again with hands clear.
8. **Pause ink** on either device suspends uploads. The local camera stays on. Resume with all dots visible. Writing still on the sheet may appear after resume. **Stop** releases the camera. **End room** revokes access. See the [Android trial guide](docs/android-trial.md).

The detector keeps pixels seen twice. A stationary pen, hand edge or shadow can still leave a permanent mark. Check each answer before continuing. Use static PDFs up to 25 MiB and 100 pages. Scans and pages with crop offsets or quarter-turn rotation are supported. Use an unsigned, unencrypted copy for worksheets with signatures, passwords or interactive forms.

## Edit, save and recover

- Choose **Finish ink**, then click an answer or choose it under **Edit answers**. Drag the outline to move it and the corner to resize. **Position and size** accepts numbers. Change color or weight, delete the answer, or erase a rectangle by dragging or entering percentages. Edits leave the paper and underlying worksheet unchanged.
- Use **Undo** and **Redo**, Ctrl+Z and Ctrl+Y, or Ctrl+Shift+Z. On macOS use Command. Each capture or completed drag is one action. Up to 40 actions per notebook survive reload. Editing after undo clears redo.
- **Add page** creates a blank whiteboard page. Use the thumbnails to return. PDFs use the page arrows or a page number. Confirm the finish prompt before leaving a PDF page with an active answer. Use **Fit**, zoom and scroll to inspect placement.
- **New whiteboard** and **Open PDF** create separate notebooks. Reopen them under **Open on this device**. On small screens, **Show setup** opens these controls. A loaded studio can reopen previously imported PDFs from IndexedDB without the service. Rename or delete under **Manage notebook**.
- Wait for **Saved on this device**. IndexedDB belongs to this browser profile and exact site address. Clearing site data, switching origins or using private browsing can make work unavailable.
- **Present** fits the current page and hides setup, invitations and editing controls. Share the studio tab through your call app. Use **Escape** or **Exit presentation** to return.
- **Export annotated PDF** downloads a separate copy with ink over the original pages and selectable source text. **Export board PDF** downloads the whiteboard pages in order. **Save PNG** composites the current page. Keep the notebook to edit its answers later.
- Keep the laptop tab open while writing. A temporary laptop disconnect pauses uploads. Reconnect in the same tab, check the restored ink and resume on the same sheet. After phone loss, finish the interrupted answer and pair again. After service loss, retain the saved copy and start a fresh interval. Check interrupted answers for missing marks.
- If a save fails, keep the tab open, download a PNG, free space and retry. **Save PNG** asks for confirmation when changes are pending or the page has an open or interrupted answer. A stale tab cannot overwrite a newer revision. Preserve anything you need before discarding unsaved changes and reopening. Only use one editing tab per notebook.

## Verify

```powershell
npm.cmd run check
npm.cmd test
uv run --locked pytest tests/vision/test_paper.py::test_missing_corner
npx.cmd vitest run web/src/notebook.test.ts
npm.cmd run smoke -- tests/e2e/notebooks.spec.ts
npx.cmd vitest run web/src/geometry.test.ts -t "center without stretching"
npm.cmd run smoke -- tests/e2e/lesson.spec.ts
npm.cmd run smoke -- tests/e2e/worksheet.spec.ts
```

`check` builds and runs everything. `test` runs pytest and Vitest. Build before running the Playwright smoke alone. It starts an isolated loopback HTTPS service on port 18443 with a temporary test certificate and uses two Chrome contexts and synthetic camera frames. Set `PAPERPILOT_TEST_PORT` to a free port such as `18444` if the default is occupied. Screenshots appear in ignored `test-results/`.

## Code map

- `service/app/main.py` starts FastAPI, serves the built client and checks access. `rooms.py` coordinates capture. `vision.py` handles registration. `capture.py` checks reference stability, filters obstructions and accumulates ink.
- `web/src/main.tsx` opens the studio or phone. `Studio.tsx`, `Camera.tsx`, `session.ts`, `geometry.ts`, `pdf.ts` and `style.css` implement the controls, transport, placement, local rendering and layout.
- `web/src/notebook.ts` defines reversible edits and capture bindings. `storage.ts` writes versioned IndexedDB transactions. `ink.tsx` renders styled and erased masks for the editor and exports. `pdfExport.ts` embeds the masks in native PDF coordinates.
- pytest discovers `test_*.py` in `tests/vision` and `tests/integration`. Vitest uses colocated `*.test.ts` files. Playwright uses `tests/e2e/*.spec.ts`.
- `assets/sample/decimals.pdf` is an original two-page practice sheet. `tests/e2e/worksheet-fixture.ts` generates cropped, rotated and image-only test pages. Keep private inputs in ignored `private/`. Build output goes to `web/dist/`.

## Start here

- [Product and success criteria](docs/00-overview.md)
- [Mounted setup and handheld Android development trial](docs/android-trial.md)
- [Dated roadmap and demo](docs/09-roadmap.md) · [Current progress](docs/PROGRESS.md)
- [Eight competition stages](docs/08-lifecycle.md) · [Codex Evidence Pack](docs/evidence/README.md) · [Submission checklist](docs/submission.md)

## Design contracts

| Document | Purpose |
|---|---|
| [01 Requirements](docs/01-requirements.md) | Stories, behavior, acceptance criteria and test IDs |
| [02 Flows](docs/02-user-flows.md) | Mermaid journeys, state transitions and recovery |
| [03 Architecture](docs/03-architecture.md) | Stack, camera pipeline, deployment, planned entry points, modules, tests and assets |
| [04 Data and API](docs/04-data-and-api.md) | Ownership, authentication, messages and failure semantics |
| [05 Frontend](docs/05-frontend.md) | Routes, UI states, design tokens and accessibility |
| [06 Testing](docs/06-testing.md) | Traceability, physical benchmarks and verification |
| [07 Decisions](docs/07-risks-and-decisions.md) | Risks, assumptions, mitigations and open decisions |

## Implementation order

The planned [pen hover preview](docs/phases/pen-hover.md) will show the estimated landing point on the board or PDF. The experiment is scheduled alongside P4 placement checks. Drawn shapes stay ordinary handwriting.

[1 · First ink](docs/phases/01-first-ink.md) → [2 · Stable handwriting](docs/phases/02-stable-ink.md) → [3 · Whiteboard editing and recovery](docs/phases/03-page-recovery.md) → [4 · PDF placement and export](docs/phases/04-teaching.md) → [5 · Evaluation](docs/phases/05-validation.md) → [6 · Release and automation](docs/phases/06-release.md)

These increments sit inside the eight-stage lifecycle. Each ends in a review and approval checkpoint. The design contracts describe the intended release. Follow [repository guidance](AGENTS.md).
