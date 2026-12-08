# Risks, decisions and open questions

[Overview](00-overview.md) · [Milestones](09-roadmap.md) · [Verification](06-testing.md)

## Confirmed decisions · 6 December 2026

- The entrant chose PaperPilot. InkLift is deferred. Use the competition's eight stages, prepare specifications and detailed phase files together, then stop before coding. No boilerplate. Pause after each implemented phase.
- Revision 2 supersedes the printed-marker proposal. The entrant approved ordinary paper, four drawn dots, automatic and assisted calibration, live whiteboard and PDF annotation, full-page and region placement, editing and sheet reuse. Edge-only detection and a tip cursor remain stretch goals.
- Normal teaching uses a securely mounted phone or equivalent fixed support. The builder currently has Android and no stand. Handheld or helper-assisted checks are useful for early discovery. Arrange fixed support before claiming release performance.
- The entrant reports submission on 3 January. The calendar uses **3 January 2027**, India time, given the current date. Treat 31 December as the internal release target. Exact cutoff and workshop-date eligibility remain to be checked privately.

## Revision · 7 December 2026

The entrant confirmed real board and PDF ink, then reported bursts of delayed writing when a hand covered one corner. The revised [P2 plan](phases/02-stable-ink.md) changes FR-04 to allow continued capture with reliable partial alignment. Compare continuity and drift under T03, T04 and T09. Try page boundaries as an optional setup aid if time permits. Preserve assisted markers and prioritize required paper reuse. Review the estimate after measuring the first iteration.

## Revision · 8 December 2026

The entrant requested a [pen position preview](phases/pen-hover.md) and website-only editing and notebook memory. Plan an optional prototype after the P2 comparison. Check projected tip accuracy against actual first marks. P3 keeps history and durable state in the laptop browser. Drawn buttons and pen gestures have no command meaning. This planning change leaves release thresholds intact.

## Proposed engineering decisions

| ID | Decision and rationale | Revisit when |
|---|---|---|
| D01 | Four dots or rings establish the writing plane. Confirm orientation, allow ordered taps and track with remaining anchors during brief coverage. | Repeated false matches or measurable drift after a small bump. |
| D02 | Retire printed ArUco sheet, fixed physical scale and ReportLab template generation. Keep pairing QR independent. Estimate initial aspect near overhead and offer correction. | User trials cannot reliably draw or orient dots. Do not silently reintroduce a printer requirement. |
| D03 | Support ordinary dark blue and black ink. Baseline every group and preserve accepted additions. | Neutral shadows or old-edge jitter cause false writing. Benchmark colors separately. |
| D04 | Editable transparent raster groups on either background, local history and digital eraser. Full page or aspect-fitted region. | Users require true stroke timing or standard editable PDF comments. |
| D05 | Keep Python/OpenCV, browser clients and one secure service. Camera frames are transient. | Measured privacy or latency warrants on-device processing. |
| D06 | Use PDF.js locally for viewing, pdf-lib for a new annotated copy, IndexedDB for source and layers. Store native page transforms. | Supported PDFs have export drift, memory pressure or content loss. |
| D07 | One writer, role-bound grants and normal window sharing. No remote PDF store. | Multiple editors become approved scope. |
| D08 | Runnable release is the baseline. Hosting is optional. Publish only after authorization. | A trusted operator and budget are confirmed. |
| D09 | Keep controls digital. Experiment separately with marker-free page boundaries and a temporary pen preview. Defer OCR and InkLift. | Review each experiment against physical accuracy and reliability before enabling it by default. |
| D10 | Separate the physical reference, active group and destination. Finish before edits or target switches. | Users repeatedly misplace answers or cannot manage the interval boundary. |

## Risk register

Likelihood and impact are estimates. The solo builder owns mitigation. Entrant decides scope changes and publication.

| Risk | Likelihood / impact | Detection and action |
|---|---|---|
| False orientation or handwriting mistaken for a dot | High / high | Test asymmetric writing and extra dots. Confirm order, track locally, hold on ambiguity and offer four-tap recovery. |
| Hand, shadow or old ink becomes permanent | High / high | Compare registered baseline, temporal evidence and independent labels. Keep clear margins, use a fresh patch and allow digital erasure. |
| Mount movement or no stand during development | Medium / high | Test exploratory handheld first, arrange secure fixed support and verify mounted conditions. Hold on blur. |
| PDF crop, rotation or zoom shifts ink | High / high | P1 tests an asymmetric box early. Store page transforms and verify independently at export. |
| Unsafe PDF or loss of source content | Medium / high | Local bounded worker, restricted content, preserve original bytes, reject unsupported documents, independent viewer checks. |
| Editing restores erased ink | Medium / high | Mask only the finished group, reject stale revisions, persist undo cursor and rebaseline. |
| Camera unavailable on laptop LAN URL | High / high | Verify a trusted HTTPS path on the real phone in P1. Document both devices' addresses, network isolation and certificate trust. |
| Latency or thermal throttling | Medium / high | P2 instrument each step. Bound queues and skip stale frames. Re-evaluate quality after lowering resolution. |
| Pending work leaks into a new sheet | Medium / high | Barriers and worker rechecks. Inject reordered messages at every transition. Explicit page changes. |
| Local data loss | Medium / high | Transactional saves, visible pending states, emergency export, downloads before origin changes. Never imply cloud backup. |
| Private video exposure or stolen invitation | Medium / high | Visible consent and destination, TLS, short one-use grants, no persistent frames, revocation, redaction and resource limits. Avoid sensitive lessons on an untrusted host. |
| Replay looks better than physical results | Medium / high | Label sample, publish physical failures and separate benchmarks. Never use sample-only performance in claims. |
| Calendar or people unavailable | High / high | Arrange fixed support, physical sessions and trial participants early. Protect release buffer. Propose reductions explicitly. Report unverified claims. |
| Dependency or asset licensing issue | Medium / medium | Track provenance and third-party notices. Use staged original writing, approved assets and compatible dependencies. |

## Open questions at the point they matter

1. Record the Android model, browser and network at the first trial. Use ordinary unruled paper and a dark pen. Arrange a secure mount or equivalent support for formal trials. No print access is needed.
2. Before sending real camera frames, select the trusted service location and certificate arrangement. Default to non-sensitive staged material and a privately controlled endpoint. No hosting purchase is assumed.
3. Before measuring final performance, confirm access to trial participants and an independent timing method. If unavailable, report the missing evidence.
4. Before publication, confirm deadline cutoff, public repository destination, appropriate license, acceptable evidence and release authorization. No private registration information belongs in Git.

## Change control

Record date, affected IDs, observation, alternatives, proposed change, effect on tests and schedule, and the user's decision. Stop before material deviations. Preserve earlier measurements and separate tuning data from evaluation. No technical decision above is a claim of verified implementation.
