# P6 · Document, ship and automate

Dec 28–31 · 12–17 hours · Review, Document, Ship, Automate

**Goal.** Deliver the reproducible project and the three competition links with explicit authorization. **In.** Release packaging, fresh installation, automation, public evidence review and rollback. **Out.** Unapproved publication, external submission, paid infrastructure or new product features.

**Trace.** US-07, FR-14, NFR-08. Run release regression for every approved requirement in [the matrix](../06-testing.md).

**Dependencies.** P5 approval, stable candidate, final results, checked eligibility window and permission before any public action. Read [lifecycle](../08-lifecycle.md), [roadmap](../09-roadmap.md), [architecture](../03-architecture.md) and [evidence](../evidence/README.md).

## Ordered work and checks

1. Update README and operator guide with tested Windows setup, exact runtimes and locks, install, environment examples, trusted HTTPS, Android pairing, mounting, four-dot calibration, region selection, paper reuse, tests, troubleshooting, limitations and data handling. Check third-party notices and rights. Preserve AGENTS.md and update stale project facts only as needed.
2. Package compiled client, service, bundled PDF.js worker and local assets, original sample worksheet and staged replay and release notes together. Verify matching protocol and asset versions. Build from a clean checkout. Record artifact digest. Keep local credentials and recordings out.
3. Exercise backend startup, readiness, socket proxying, expiry and shutdown. Inspect all client entry points on the packaged origin. Verify a fresh mounted phone-to-laptop lesson, PDF placement on a rotated page, independent export and a separate replay. Check browser-origin storage behavior on upgrade.
4. Prepare a versioned runnable release and rollback instructions. Obtain permission for public repository and release actions. Verify the downloadable artifact as a fresh user. If permission is pending, leave a local candidate and mark Ship pending.
5. Complete automation for locked builds, type checks, unit, protocol, deterministic dot and reference fixtures, edit history, PDF placement and export, browser and accessibility regressions. Keep secrets out of untrusted jobs. Publish sanitized test artifacts only. Exercise a controlled failing case in isolation and the unchanged passing suite. Link actual workflow runs. If the release changes, rebuild and recheck it.
6. Audit the evidence pack across all eight stages. Verify actual model and effort records, capability choices, human reviews, commit links, measured results and remaining limitations. Ensure screenshots contain no active invitations. Review repository history for private material.
7. With authorization, verify public repository, evidence and live or runnable release links signed out. Use the [submission checklist](../submission.md). Obtain separate permission before sending anything externally. Record submission status without personal form data.

**Tests to write.** T13 packaged startup and sample smoke, manifest integrity, clean-build instructions and regression workflow failure propagation. Retain T01–T12 and T14–T17. Rehearse recovery of saved pages before rollback.

**Definition of done.** Reproducible version and clean-install evidence, authorized accessible links, actual automation results, reviewer-ready documentation and known limitations. A local package alone leaves publication pending. Only a verified receipt closes submission.

**Demo.** Follow the [release script](../09-roadmap.md) from the public instructions. Open the evidence trail for one defect and its automated regression.

**Rollback.** Stop new sessions, notify active writers to export and close, restore the previous tested matching client/service pair on the same origin and rerun smoke. For a first release withdraw the broken artifact with authorization, document the issue and issue a corrected version. Keep old evidence and avoid destructive storage migrations.

Update [progress](../PROGRESS.md) and report results, blocked actions and any remaining submission steps. Stop for review.
