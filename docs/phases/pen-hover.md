# Pen hover preview

**Planned experiment · 8 December 2026.** After the [P3 editor](03-page-recovery.md), prototype a live cursor on the whiteboard and the existing PDF preview. Check placement again with the expanded P4 PDF controls. Estimate the work after the first trial. Keep P2 acceptance and P3 editing independent of cursor availability.

## What the teacher sees

Turn on **Show pen position** in the laptop studio. Hold an ordinary pen just above a clear part of the selected paper area. A small hollow ring previews where the tip would land on the board or inside the chosen PDF box. Move the pen to aim, then write. Confirmed writing appears through the usual capture path. Moving the pen through the air leaves no trail and activates no commands.

The ring shows an estimate. With one camera, raising or tilting the pen can shift the projected location. A hidden tip gives no reliable position. The first version makes no contact, height or pressure claim. If the ring cannot be placed reliably, hide it and continue normal ink capture.

## Implementation order

1. Collect staged hover, touch, write and lift sequences with consent. Include left and right hands, ordinary black and blue pens, different grips, shadows, resting pens and a tip that disappears behind fingers. Label visible tips and the first revealed ink independently. Use separate sessions for evaluation.
2. Try locating the visible endpoint of the pen shaft near the hand. Compare candidates against recent motion and the paper boundary. Reject ambiguous endpoints, old strokes and fingers. Test whether masking a confidently identified pen reduces false permanent marks without losing dots or thin strokes. Keep that change separate from the cursor experiment.
3. Map a fresh tip estimate through the current paper alignment and selected source patch. Send only transient normalized coordinates, confidence, observation age and the active capture identifiers needed for placement. Use the studio's existing destination transform, including aspect fit, zoom, pan and PDF rotation. Keep PDF content local.
4. Draw the ring in a separate display layer. Drop old or out-of-order estimates. Clear it on uncertainty, timeout, leaving the patch, pause, hold, finish, disconnect, page or binding change, and when disabled. A missing update must expire even if the stream stalls. Keep at most the latest estimate and prioritize ink delivery.
5. Keep cursor data out of masks, notebook storage, undo history, replay recordings and exports. The website owns all editing, saving, recovery and navigation. Paper marks, hovering and drawn button shapes never invoke commands.

## Trial and release decision

- Hover at the center and corners, then make one dot at each location. Compare the last visible ring with the first revealed mark. Report median and worst placement error in page units, jitter while still, lag, missed tips and false cursors. Repeat for a half-sheet patch, a PDF box and multiple zoom levels. Separate near-paper and raised-tip results.
- Hover without touching, sweep across existing writing, rest the pen, cover the tip and interrupt the stream. Require zero new ink or edits from hovering and no stale cursor on recovery. Check saved, reopened and exported pages for cursor leakage.
- Compare capture latency and small-symbol survival with the feature on and off. Agree on usable accuracy and lag from the pilot before evaluating fresh sessions. Keep the preview optional and off by default until it helps aiming reliably. Record failures and supported conditions.
