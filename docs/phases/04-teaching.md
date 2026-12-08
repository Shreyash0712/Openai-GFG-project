# P4 · PDF annotation, presentation and export

Dec 20–23 · 22–30 hours · Build, Test, Review, Document

**Goal.** A tutor can open a local worksheet, write into any chosen answer box and deliver a correctly positioned annotated copy.

**In.** Complete PDF workspace, whole-page and region mapping, shared editing, presentation, export and accessibility. **Out.** InkLift, arbitrary desktop overlays, interactive forms, signed/encrypted PDF editing, native PDF comment objects and conferencing.

**Trace.** US-04 through US-10. FR-07, FR-09 through FR-12, FR-15 through FR-19. NFR-03 through NFR-06, NFR-09.

**Dependencies.** P3 approval, P1 placement proof, durable group model. Read [architecture](../03-architecture.md), [screens](../05-frontend.md), [requirements](../01-requirements.md) and [verification](../06-testing.md).

## Ordered work and checks

1. Create original fixtures with selectable text, scanned backgrounds, nonzero crop offsets, quarter turns, mixed aspect ratios and known landmarks. Add invalid and unsupported inputs. Record provenance.
2. Complete local PDF.js loading, bounded render worker, text layer and page navigation. Validate before import, store immutable bytes once and reopen without server access in the loaded studio. Disable document actions and external requests.
3. Test and implement inverse viewport mapping and native page transforms. Preview the actual fitted region. Preserve orientation and offsets for sparse writing. Verify on zoom, pan, device scale and page revisits.
4. Apply the shared editor to PDF pages. Confirm finish before changing question. Try a second answer from the same physical sheet. Verify erasure affects only the selected overlay.
5. Build board PDF, annotated PDF copy and composited PNG export. Place lossless transparent ink into original page space. Reopen independently, check landmarks and source hash, extract original text and inspect untouched pages. Exercise failure and retry.
6. Review backend messages and logs for privacy. Only opaque capture bindings and masks belong to the service. Block stale groups. Verify source bytes and page titles never leave the laptop.
7. Finish presentation mode, keyboard alternatives, zoom, loading, error and mobile states. Inspect Android and Windows layouts, screen readers and actual screen sharing. Record screenshots without invitations.

**Tests to write.** T06 restore imports, T07 independent output, T08 accessibility, T10 privacy, T14 import failures, T15 transform round trips, T16 editing and T17 reuse.

**Definition of done.** Both workspaces complete real lessons. The annotated copy preserves placement, source text and order. Original bytes remain unchanged. Report accessibility gaps and any missed NFR-09 tolerance. Freeze feature scope.

**Demo.** Target an answer box, write large on paper, move and undo, zoom, annotate a rotated second page, export and compare the two files.

**Pen preview follow-up.** If the [hover prototype](pen-hover.md) is available, verify the ring follows the selected PDF box through cropping, rotation, zoom and pan. Check that exports contain only committed content. Keep the normal PDF workflow usable with the preview disabled.

**Rollback.** Preserve original bytes and notebooks. Restore the previous compatible renderer/exporter, leave PNG recovery available and flag PDF failures. Never overwrite a source file.

Update [progress](../PROGRESS.md) and [evidence](../evidence/README.md). Stop for P5 approval.
