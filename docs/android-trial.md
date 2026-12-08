# Android setup and first physical trial

[First increment](phases/01-first-ink.md) · [Measurement protocol](06-testing.md)

**Normal use requires a steady overhead view.** Use a secure phone stand, arm or equivalent fixed support so the writer has both hands free. A mount is a physical convenience and improves repeatability. Calibration still has to tolerate small bumps. The builder currently has no stand. Handheld or helper-held trials can start development. Label them separately and arrange fixed support for the release benchmark.

## Prepare ordinary paper

1. Use unruled, flat white paper, an ordinary dark blue or black pen and diffuse light. Draw four dots or hollow circles roughly 5–8 mm across in a broad rectangle. Leave clear paper around each. Avoid writing across the dots. No printer, ruler or measured spacing is required.
2. Frame all four dots with a little margin in the normal Android rear preview. Start nearly overhead. Check for glare and shadows as the writing hand moves. Record phone model, browser and support method.
3. For an early one-handed trial brace an elbow and keep the camera near overhead, or ask a helper. Never balance an unsecured phone above the work surface.

## Phase 2 comparison

Follow the [startup and pairing instructions](../README.md). The current build suggests corners and accepts manual corrections. Finish before changing targets. Repeat on the first page of the [practice worksheet](../assets/sample/decimals.pdf). Capture observations before closing the tab.

1. Open the studio on the laptop. Pair privately using the QR or invitation link. Check the HTTPS destination before consenting to temporary camera processing. Use staged writing.
2. Freeze the view. Verify upper left, upper right, lower right and lower left from the writer's perspective. Correct the numbers if needed. Check the rectified preview and confirm orientation.
3. In whiteboard mode choose the full area. Lift your hand, click **Start ink** on the laptop and wait for **Write now**. Write “0.5 − 0.2 = 0.3” and draw a right-pointing arrow. A flipped arrow reveals orientation errors.
4. Cover the bottom-left dot for a few seconds. Write an exposed decimal and check the laptop **before uncovering the dot**. Cover earlier writing, reveal a fraction and nudge the sheet. Record missing symbols, extra edges, delays and taps. Repeat in a PDF answer box.
5. Cover two dots. Check that the last good ink stays visible and new marks wait until all dots return. Pause on one device and resume on the other. Check that hiding the phone tab stops capture. Pair again if needed.
6. Finish the answer. Choose a clear half under **Paper to capture** and a different PDF box under **Ink placement**. Start again. Confirm the unchanged sheet adds nothing. Write inside and outside the clear half. Only the inside mark should appear in the new box. The earlier answer should remain in place.
7. Record support, pen, lighting, setup time and interruptions in the [Phase 2 record](evidence/stable-ink.md). Keep handheld, helper-held and mounted trials separate. Reserve independent sheets and sessions for evaluation.

## Once placement and editing exist

Open the staged two-page PDF locally. Select a small box beneath a question and a clear patch of paper. Rebaseline, write, finish, move the answer and undo. Zoom and return. Switch to page two and use a different patch on the same paper. Confirm old marks stay absent. Digitally erase one part. Export a copy and compare both pages in an independent viewer. Verify the original file remains unchanged.

| Observation | First check | Engineering follow-up |
|---|---|---|
| Rotated or mirrored ink | Tap order and top edge | Inspect preview-to-frame conversion and winding |
| Double outlines | Moving or curled paper, blur | Check independent landmarks and reference registration |
| Missing decimal | Ink visibility, focus, lighting | Inspect consented development masks and small-component filtering |
| Old marks reappear | New reference captured before writing? | Check baseline identity, source bounds and late group revisions |
| Answer moves after zoom | Preview box and original crop | Inspect page transform, rotation and device scale |
| Phone camera unavailable | Trusted HTTPS, permission, network isolation | Verify exact origin and certificate trust |
| Lag | Slow exposure, network or worker | Separate stage timings, hold rate and queue depth |

Log device, mount, pen, lighting, method, timing and failures in [evidence](evidence/README.md). Avoid publishing raw personal footage. This trial cannot replace frozen physical evaluation.
