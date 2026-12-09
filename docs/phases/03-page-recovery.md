# P3 · Editable whiteboard, durable groups and recovery

Original estimate Dec 16–19 · 19–26 hours. [Implementation and verification](../evidence/notebooks.md) recorded 9 December. The physical lesson remains open.

**Goal.** Complete a multi-page whiteboard lesson with reversible editing, durable history and explicit recovery. **In.** Shared editor, immutable source masks, local notebook, group barriers and reconnection. **Out.** General PDF export, accounts and cloud history.

**Trace.** US-04, US-06, US-09, US-10. FR-02, FR-08 through FR-12, FR-16 through FR-19. NFR-03, NFR-04, NFR-05. FR-11 covers emergency PNG here.

**Dependencies.** P2 approval and stable capture revisions. Read [protocol](../04-data-and-api.md), [flows](../02-user-flows.md), [screens](../05-frontend.md) and [tests](../06-testing.md).

## Website controls and storage

The laptop studio owns undo, redo, erasing, page changes, autosave, reopening and recovery. Provide visible controls and keyboard access. Persist notebooks and at least 20 reversible actions per notebook in this browser's IndexedDB. Show pending, saved and failed states. Explain that clearing site data can remove local work. The phone can still control capture. Paper supplies alignment marks and handwriting only.

Include a negative test in T16. Draw an undo arrow, a save icon and a boxed “Next” on paper. Verify each behaves like ordinary writing and none changes history, saves on command or switches pages. The planned [hover cursor](pen-hover.md) also has no command authority.

## Ordered work and checks

1. Write state tests for arm, baseline, finish, durable acknowledgement and interrupted groups. Implement server barriers, idempotence and late-worker rejection. Prove old frames cannot reach another target.
2. Implement IndexedDB notebook, pages, group binding and saved revision transactions. Freeze the destination before arming. Compare image and transform after reload.
3. Build whiteboard creation, add page, thumbnails, zoom, pan, fit, full-page and bounded placement. Finish before switching targets. Persist view independently from page coordinates.
4. Implement selection, move and proportional resize with pointer and numeric controls. Test asymmetric placement across zoom. Keep source pixels immutable.
5. Add color, thickness, group delete and local erase masks. Coalesce gestures into reversible commands. Test 20 undos, redo after reload, branch invalidation and no effects on other layers.
6. Implement room expiry, revocation, reconnect, snapshot reconciliation and interrupted recovery. Preserve local edits after service restart. Never rebind an old group to the current view.
7. Inject storage exhaustion, pause, show unsaved state and emergency PNG. Confirm abandonment or local deletion. Inspect both clients during failures. Rebaseline and confirm previously erased ink stays absent.

**Tests to write.** T02 revocation, T05 barrier races, T06 storage and refresh, T07 emergency output, T08 controls, T10 isolation, T14 board pages, T15 placement, T16 history and T17 reuse.

**Definition of done.** A two-page physical lesson survives refresh and a dropped connection. All planned group edits work and undo correctly. Late frames cannot restore deleted ink. Quota and recovery limitations are visible.

**Demo.** Write, resize, recolor, erase and undo. Add a page using clear paper space. Disconnect, reconnect, reload and compare.

**Rollback.** Export local work first. Preserve earlier storage readers or supply read-only recovery. Restore a compatible client/service pair. Never clear storage as a migration shortcut.

Update [progress](../PROGRESS.md) and [evidence](../evidence/README.md). Stop for P4 approval.
