# Data and API contract · proposed v1

[Architecture](03-architecture.md) · [Flows](02-user-flows.md) · [Verification](06-testing.md)

Examples describe the intended release protocol. Bracketed credentials are deliberately unusable. The [P3 implementation notes](evidence/notebooks.md) describe the current subset. The examples below include planned release behavior.

## Ownership and data model

| Entity | Fields and invariants | Lifetime |
|---|---|---|
| Room | random id, mode, state, epoch, activeGroupId, calibrationId, baselineId, expiry, grants, latest mask and savedRev | Service RAM until end, expiry or restart |
| Grant | digest of random capability, role, roomId, expiry, revoked flag. Invite is a separate one-use grant. | RAM on service |
| Calibration | id, frozen sample nonce, four ordered normalized centers, upright dimensions, aspect, inset, quality, confirmed orientation | RAM for active sheet |
| Reference | id, calibrationId, source rectangle, normalized reference and old-ink mask | RAM for current interval only |
| Frame | authenticated room, epoch, seq, upright dimensions, optional group and reference during alignment, JPEG | Bounded transient input |
| Mask | group, calibration, baseline, epoch, increasing rev, source-sized alpha PNG, quality | Active service snapshot and durable studio copy |
| Notebook | local ID, mode board or pdf, title, immutable local PDF Blob and digest if applicable, ordered page IDs, timestamps, history cursor | Studio IndexedDB |
| Page | stable ID, notebook, order, logical bounds, PDF index, crop, rotation, unit scale if applicable, ordered group IDs | Studio IndexedDB |
| InkGroup | opaque ID, page ID, calibration and reference IDs, source patch, destination, affine transform, mask Blob reference, erase mask, style, z order, last durable rev, open/finished/incomplete | Studio IndexedDB |
| Edit | local ID, notebook revision, type, affected group/page, before and after references, cursor | Studio IndexedDB |
| Observation | aggregate timings and quality reasons, no content or secrets | Session diagnostics, only sanitized reports retained |

The server owns capture order. The studio creates opaque group IDs and owns the private mapping to document pages. Use UTC for display and server expiry. Never order writes by phone wall time. Rectangle examples are x,y,width,height. Paper coordinates use normalized top-left origin. PDF coordinates use native user space. Transform arrays contain six affine coefficients. Reject nonfinite or singular matrices. Preserve compatibility or offer read-only export before a migration.

Example local record, never sent to the service. This 400 × 200 mask fits the 180 × 120 upright board box from the architecture example.

```json
{"id":"g1","page":"board2","source":[0.1,0.2,0.4,0.2],"destination":[90,300,180,120],"transform":[0.45,0,0,0.45,90,315],"mask":"blob7","erase":null,"color":"#142C68","weight":1,"status":"finished","rev":7}
```

The example assumes a square calibrated paper plane. Store source dimensions explicitly. A group transform maps group-local mask pixels to page space. Recompute presentation from immutable originals and the current command cursor. Store the source once. Check available space before import, avoid duplicating source bytes per edit and collect only blobs unreachable from pages and retained history.

## Authentication and privacy

Use cryptographically random 256-bit bearer capabilities over TLS. A room ID alone grants nothing. Store token digests on the service and compare securely. Keep role tokens in tab-scoped session storage for refresh only, clear on end, and exclude from notebooks, URLs, analytics and logs. Prevent injection with a restrictive same-origin script policy and text-only rendering of labels.

1. Host creates a room. Encode the invitation as /join#room=r7&invite=[one-use-secret]. Generate locally. Read the fragment, immediately scrub browser history with replaceState and send the secret only in a POST body. Provide copy link as the accessible alternative. Never share that link in a presentation.
2. Atomically consume a valid invite within 120 seconds. Reject simultaneous claims after the first. An invite authorizes one camera, which can submit frames and pause. Only the host can rotate, revoke, arm or finish groups or end. Both can request resume on the current sheet. When identity is uncertain require host confirmation. Rotation invalidates older invitations. Replacing a camera requires explicit revocation.
3. Browser WebSocket authenticates in its first control message within five seconds. Validate the exact Origin on upgrades and state-changing HTTP requests. Permit one active socket per grant. New authenticated connection invalidates the old connection and its pending inputs. Close expired or revoked sockets immediately. No frame before consent and authentication. No open cross-origin requests.
4. Invalidate after 15 minutes without meaningful activity or 2 hours total, whichever comes first. Warn a minute before expiry. Heartbeats alone do not extend idle time. End releases frame buffers, revokes grants and removes room state. Avoid persistence through proxy logs, error uploads, caches and debug recording. Show the actual service origin before enabling capture.

## HTTP surface

Prefix /api/v1. JSON requests except public downloads. Send Authorization Bearer [host] for host routes. Use no-store on every private response. Examples omit standard headers. Public room creation is origin checked, rate limited and capacity limited. Reserve a protected deployment for private lessons.

| Method and route | Role and request example | Success example |
|---|---|---|
| GET /health | Public, no body | 200 {"status":"ready","protocol":1} |
| POST /rooms | Public {"mode":"live"} | 201 {"room":"r7","host":"[host]","invite":"[invite]","inviteTtlSec":120,"epoch":1} |
| POST /rooms/r7/invites | Host {} | 201 {"invite":"[new]","inviteTtlSec":120} |
| POST /rooms/r7/claim | Public {"invite":"[invite]"} | 200 {"camera":"[camera]","room":"r7","epoch":1} |
| DELETE /rooms/r7/camera | Host, no body | 204, hold board, increment epoch, invalidate camera and invites |
| DELETE /rooms/r7 | Host, no body after save barrier | 204, close sockets and erase transient state |

POST /rooms with {"mode":"replay"} returns host, room and epoch only. Its input is a fixed packaged fixture. Reject claims, invitations and camera frames in replay. Health reveals no user data. No server endpoint serves saved notebooks or accepts arbitrary file paths. Exports and deletion are local UI operations.

Return a consistent error such as {"error":"invite_expired","retryable":false,"action":"request_new_invite"}. Use 400 invalid request, 401 missing or invalid credentials, 403 wrong role or origin, 404 unknown authenticated resource, 409 already paired, wrong state or unsaved work, 410 expired known invitation, 413 excessive input, 429 throttled with Retry-After, 503 capacity. Avoid distinguishing unknown rooms to unauthenticated callers. Never echo credentials. Initial limits per source are 10 creations/minute and 20 claims/minute with deployment-wide capacity enforcement.

## Duplex channel

Connect to /api/v1/rooms/r7/stream using WSS. Text controls are JSON up to 8 KiB with protocol version negotiated at hello. Reject unknown version and unsupported fields. Each transition command has a commandId and expected epoch. Commands concerning an active group include its ID. Deduplicate the last 128 command IDs per room, return previous results for matching repeats and reject conflicting reuse. Stream frames and save acknowledgements use sequence or revision instead. Reject stale epochs and wrong roles before processing.

Examples below are independent message shapes. Always use the epoch and identifiers from current state. Each accepted transition returns authoritative state and the triggering commandId.

| Sender | Example | Effect |
|---|---|---|
| Either | {"type":"hello","v":1,"token":"[role]"} | Authenticate. Only the host receives ink masks. |
| Service | {"type":"state","epoch":1,"state":"aligning","reason":"confirm_dots"} | Also include expiry, current group, calibration, reference and revision when present. |
| Camera | Binary JPEG header {"type":"frame","epoch":1,"seq":42,"width":1080,"height":1440} | During alignment the group can be absent. During live capture require group, calibration and baseline fields as well. |
| Service | {"type":"receipt","seq":42,"disposition":"queued"} | Transport only. Other dispositions include replaced, stale and throttled. |
| Camera | {"type":"freeze","commandId":"a1","epoch":1,"seq":42} | Pause on the nominated next admitted sequence. Retain that sample on phone and service or reply retake. No raw preview to studio. |
| Service | {"type":"proposal","sample":"s1","seq":42,"points":[[0.1,0.1],[0.9,0.1],[0.9,0.9],[0.1,0.9]]} | Show ordered proposal on that frozen phone preview. Empty points requests manual taps. |
| Camera | {"type":"calibrate","commandId":"a2","epoch":1,"sample":"s1","points":[[0.1,0.1],[0.9,0.1],[0.9,0.9],[0.1,0.9]],"aspect":1} | Validate orientation, fit and inset. Issue calibration ID. Reject expired samples and retake after movement. |
| Camera | {"type":"source","commandId":"a3","epoch":2,"calibration":"k1","rect":[0.1,0.2,0.4,0.2]} | Select patch inside writable inset while idle. Default to full inset. Broadcast bounds and canonical pixel dimensions, no image. |
| Host | {"type":"arm","commandId":"a4","epoch":3,"group":"g1","calibration":"k1"} | Host already saved binding to a page and destination. Freeze source and create candidate reference. |
| Either | {"type":"acceptReference","commandId":"a5","epoch":4,"group":"g1","sample":"s2"} | Confirm hands-clear stable reference. Issue baseline ID and signal Ready. Reject a changed or stale sample. |
| Service | Binary PNG header {"type":"mask","group":"g1","calibration":"k1","baseline":"b1","epoch":5,"rev":7,"width":400,"height":200} | Complete transparent mask for this group only. |
| Host | {"type":"saved","group":"g1","epoch":5,"rev":7} | Acknowledge durable transaction. Reject future revisions. |
| Either | {"type":"pause","commandId":"c1","group":"g1","epoch":5} | Freeze mask, stop upload and clear candidates. |
| Either | {"type":"resume","commandId":"c2","group":"g1","epoch":6,"sameSheet":true} | Realign before writing. Preserve reference only with continuous identity. |
| Host | {"type":"finish","commandId":"c3","group":"g1","epoch":7,"acceptIncomplete":false} | Freeze, send final mask and await durable acknowledgement before releasing binding. Allow cancellation of an empty pending group. |
| Host | {"type":"snapshot"} | Return state and active full mask if present. |
| Replay host | {"type":"replay","action":"step","commandId":"d1","epoch":1} | Play, pause, step or reset the isolated fixture. |
| Service | {"type":"error","code":"stale_epoch","action":"refresh_state"} | Recover from current state. |

For binary messages use a 4-byte unsigned big-endian header length, UTF-8 JSON header ≤2 KiB and remaining bytes as a single image. Camera JPEG ≤1 MiB and ≤3 megapixels, maximum side 2048. Verify file signature and bounded dimensions before allocating decode buffers. Reject dimension disagreement, truncated data and non-JPEG formats. Masks are lossless PNG ≤2 MiB. Limit camera input to 10 frames/s. Throttle transient excess, close repeated abuse. Use close 1008 for policy, 1009 for size, 1011 for service failure. Do not treat validation failures as retry loops.

## Local editing contract

The studio owns import, page selection, placement, undo, redo and export. None requires a server document endpoint. Keep the original Blob immutable. Store a page-space placement and separate edit deltas. Each action checks the current local notebook revision, commits its inverse and advances the history cursor in one transaction. A second tab with a stale revision must reload or remain read-only. For bounded erasure retain the removed mask area for undo. Include history and source references in quota estimates. Deleting a notebook removes all reachable private data owned exclusively by it.

## State, races and recovery

- Every change of calibration, source, group, reference, pause state, connection or finishing barrier advances the epoch and invalidates older jobs. Send new state to both clients. Recheck socket generation and full identity at worker completion. Never accept a changed target based only on the same page number.
- Freeze retains one matching sample until confirmation, retake, disconnect or room expiry. Show a numbered, editable order on the phone and validate against subsequent frames before locking. After arm, accept a stable hands-clear reference automatically. Use `acceptReference` for manual review when needed. Tie each proposal to the buffered sample, sequence and current epoch. Reject stale tokens and changed scenes. Signal Ready on both devices.
- Only live writes ink. Hold continues alignment observations. Pause suspends uploads. A transient quality failure invalidates in-flight work, clears candidates and retains committed ink. Unknown sheet identity requires finish, recalibration and a new reference. Restarting the phone camera always needs local consent.
- Use increasing seq per epoch. Skip samples above one frame of socket backlog or two outstanding receipts. Reject duplicates and late frames. Keep one pending frame per room. Throttle or expire stalled clients.
- Studio binds each active group to its original page and transform before arming. Transactionally replace only the raw mask of an open group with a newer revision. Do not append full snapshots as strokes. Store edit commands separately. A barrier may acknowledge an identical revision under a new epoch after verifying the bytes and status. A zero-revision empty mask is valid. Completed groups reject all further input.
- Zoom and pan are local. A request to edit, change target, switch page, replace paper or close waits for finish and durable acknowledgement. Reconnecting during finish preserves that barrier. Revoke holds current work and invalidates old input. Only arm the next group after the previous binding closes.
- On disconnect hold, retry at 1, 2, 4, 8 then 15 seconds with jitter and manual stop. Reauthenticate, request state, verify group identity and compare revisions. If the server is behind or the room expired, preserve local ink as interrupted and start a fresh group. Never infer a destination from the current viewport.
- On quota failure pause, keep the latest pending bitmap bounded, offer an emergency PNG and retry. Require explicit incomplete acknowledgement to abandon a pending save. Normal DELETE requires no open group. Allow DELETE /rooms/r7?discardPending=true only after explicit warning. Close clears grants, references and temporary buffers. Deleting the local notebook separately removes its source copy, masks, edits and indexes. External files remain.
