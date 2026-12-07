# PaperPilot

Write on ordinary paper and see your ink appear on a laptop whiteboard or directly over a local PDF. Draw four solid dots, mount the phone above the sheet, pair it once and confirm the writing area. No printer, special pen or tablet is required.

**Phase 1 delivered real Android ink to the board and a local PDF.** The current build can pause when a hand covers a corner. The next phase starts with continuous capture during ordinary writing. [Phase 2 plan](docs/phases/02-stable-ink.md) · [Trial evidence and open checks](docs/evidence/first-ink.md)

Work is temporary. Refreshing the studio ends capture and clears the page. Starting another interval replaces the displayed ink after confirmation. Editing, saved notebooks and export are planned for later phases. InkLift is deferred.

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
4. Lift your hand and click **Start ink** under **Phone camera** on the laptop. The next aligned frame becomes the reference. Wait for **Write now**, then write a new decimal and arrow inside the clear area on the phone. Lift your hand and check for **Ink detected**. Choose **Finish ink** when the result is visible.
5. Open the [practice worksheet](assets/sample/decimals.pdf), accept clearing the board, choose **Select area** and drag inside question 2. Alternatively enter x 44, y 508, width 512 and height 192 in **Area coordinates**. Repeat step 4 on clear paper and zoom. The dashed box is the destination and the solid outline fits the entire writable inset.
6. If a corner disappears, the phone keeps sending frames and the board holds its last image. Show all four markers on the same sheet again. Two valid observations resume capture using the original reference. For a large jump, move back toward the previous view. Use **Finish ink** and **Retake** if you change the sheet or orientation. **Stop** releases the camera. **End room** revokes access. See the [Android trial guide](docs/android-trial.md).

The single-frame comparison can show hand edges or shadows and temporarily lose covered ink. Keep dots unobstructed and wait for a clear image before finishing. Use ordinary static PDFs up to 25 MiB and 100 pages. The preview renders the first page as a bitmap.

## Verify

```powershell
npm.cmd run check
npm.cmd test
uv run --locked pytest tests/vision/test_paper.py::test_missing_corner
npx.cmd vitest run web/src/geometry.test.ts -t "center without stretching"
npm.cmd run smoke -- tests/e2e/lesson.spec.ts
```

`check` builds and runs everything. `test` runs pytest and Vitest. Build before running the Playwright smoke alone. It starts an isolated loopback HTTPS service on port 18443 with a temporary test certificate and uses two Chrome contexts and synthetic camera frames. Screenshots appear in ignored `test-results/`. Use the default environment for tests in a fresh shell.

## Code map

- `service/app/main.py` starts FastAPI, serves the built client and checks access. `rooms.py` coordinates capture. `vision.py` handles registration and reference subtraction.
- `web/src/main.tsx` opens the studio or phone. `Studio.tsx`, `Camera.tsx`, `session.ts`, `geometry.ts`, `pdf.ts` and `style.css` implement the controls, transport, placement, local rendering and layout.
- pytest discovers `test_*.py` in `tests/vision` and `tests/integration`. Vitest uses colocated `*.test.ts` files. Playwright uses `tests/e2e/*.spec.ts`.
- `assets/sample/decimals.pdf` is an original two-page practice sheet. Keep private inputs in ignored `private/`. Build output goes to `web/dist/`.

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

[1 · First ink](docs/phases/01-first-ink.md) → [2 · Stable handwriting](docs/phases/02-stable-ink.md) → [3 · Whiteboard editing and recovery](docs/phases/03-page-recovery.md) → [4 · PDF placement and export](docs/phases/04-teaching.md) → [5 · Evaluation](docs/phases/05-validation.md) → [6 · Release and automation](docs/phases/06-release.md)

These increments sit inside the eight-stage lifecycle. Each ends in a review and approval checkpoint. The design contracts describe the intended release. Follow [repository guidance](AGENTS.md).
