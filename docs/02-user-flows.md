# User flows and recovery

[Requirements](01-requirements.md) · [Protocol](04-data-and-api.md) · [Screens](05-frontend.md)

## First use · US-01 to US-04

Mount the phone securely above flat, unruled paper. Draw four filled dots near the corners of an approximate rectangle. Leave space outside each dot and keep handwriting inside the inset shown during setup. The camera sees paper. The laptop displays a separate whiteboard or local PDF.

```mermaid
flowchart TD
  home[Open studio] --> choose{Workspace}
  choose -->|Blank| board[Create whiteboard]
  choose -->|PDF| local[Validate local file and show pages]
  local -->|Unsupported| retry[Explain limitation and choose another file]
  retry --> choose
  local -->|Ready| pair[Pair phone with QR or link]
  board --> pair
  pair --> consent{Consent to processing}
  consent -->|Decline| help[Keep local editing and offer sample]
  consent -->|Allow| detect[Propose dots and top edge]
  detect --> verify{Correct corners and orientation}
  verify -->|No| taps[Tap four points in order]
  taps --> verify
  verify -->|Yes| ready[Lock after three stable observations]
  ready --> target[Choose physical area and digital destination]
  target --> baseline[Start ink and lift hand for automatic reference]
  baseline --> live[Write after Ready appears]
```

If permission fails, identify denial, busy camera or insecure origin separately. For ambiguous dots, freeze a preview on the phone, order top left, top right, bottom right and bottom left, allow correction and show upright alignment. Retake after movement. Never assign orientation solely from identical dots.

## Placing an answer · US-08 to US-10

```mermaid
sequenceDiagram
  participant Writer
  participant Studio
  participant Service
  participant Phone
  Writer->>Studio: Select page 2 and answer box
  Phone->>Service: Confirm corners and usable source patch
  Studio->>Studio: Persist group ID and fixed page transform
  Studio->>Service: Arm opaque group after alignment
  Phone->>Service: Send consented reference frames
  Service->>Service: Check alignment and capture stable hands-clear reference
  opt Reference needs review
    Service-->>Studio: Request correction or confirmation
    Studio->>Service: Confirm current sample or retry acquisition
  end
  Service-->>Studio: Ready for new ink
  Service-->>Phone: Ready for new ink
  Phone->>Service: Send consented frames
  Service-->>Studio: New ink mask with group and revision
  Studio->>Studio: Save mask and paint over local page
  Studio-->>Service: Acknowledge durable revision
  Writer->>Studio: Finish group before changing target
  Studio->>Service: Freeze and request final revision
  Service-->>Studio: Final mask
  Studio->>Studio: Save and unlock editing
  Studio-->>Service: Confirm final save
```

For a whiteboard the same flow uses a blank background. Default source and destination cover their usable areas. For a PDF box, drag or enter bounds. Preview the fitted footprint. Use another clear patch for question 3 and baseline again with the earlier marks visible. Writing before Ready can be absorbed into the reference. Do not reuse a fully inked area.

## Tracking and recovery · US-02, US-03, US-06

```mermaid
stateDiagram-v2
  [*] --> Calibrating
  Calibrating --> Armed: Confirm ordered points
  Armed --> Reference: Lock group and source
  Reference --> Live: Accept stable hands clear baseline
  Live --> Live: Corner covered with reliable alignment
  Live --> Holding: Alignment or identity uncertain
  Holding --> Live: Continuous identity and stable relock
  Holding --> Review: Uncertain alignment or changed sheet
  Live --> Paused: Stop sending
  Paused --> Holding: Explicit resume
  Live --> Saving: Finish
  Review --> Saving: Keep confirmed result
  Paused --> Saving: Finish paused group
  Saving --> Armed: Durable acknowledgement
  Armed --> Calibrating: Change paper or orientation
  Armed --> [*]: End
```

The writer sees the last accepted ink while held. A brief blur may relock after three valid observations with consistent geometry. If orientation or identity is uncertain, close the group with an incomplete warning as needed, confirm corners again and start a fresh reference. Never silently merge different sheets. Pausing the same group preserves its reference. New marks written during pause may appear on resume.

## Editing, export and errors · US-04 to US-10

```mermaid
flowchart TD
  saved[Finished group] --> edit[Select and adjust placement or ink]
  edit --> undo[Undo or redo an action]
  undo --> inspect[Inspect at different zoom]
  edit --> inspect
  inspect --> again{More writing}
  again -->|Yes| next[Select target and take fresh reference]
  again -->|No| exportFile[Export PDF copy or page PNG]
  exportFile -->|Success| review[Open independent viewer]
  exportFile -->|Failure| recover[Keep local notebook and retry]
```

| Situation | Visible response and recovery |
|---|---|
| Expired invitation, duplicate claim or wrong phone | Show device state. Revoke and issue a fresh private link. |
| Dots missing, false candidate, rotated phone or blocked corner | Name the affected corner. Hold ink. Restore view, correct order or recalibrate. |
| Shadow, hand or overlapping old marks | Retain known ink. Lift hand. Retry in clear space if an addition cannot be distinguished. |
| Change target during capture | Offer Finish and switch or Stay. Zoom and pan alone never change placement. |
| Late frame after edit or target change | Discard it. Never replay a finished mask over an edited group. |
| Phone hidden or locked | Stop tracks and sending. On return obtain explicit resume and verify tracking. |
| Host refresh or dropped network | Hold. Retry with bounded backoff, authenticate, fetch active snapshot and compare revision. If room is lost, restore durable groups and start a new interval. |
| Save failure | Show pending state, pause, retain the latest image in memory and offer emergency PNG. Retry after freeing space or explicitly finish incomplete. |
| Invalid, encrypted, oversized or unsupported PDF | Explain why. Leave current notebook untouched. Offer another file or blank board. |
| Wrong destination or accidental erasure | Finish, select and reposition the group or undo the edit. Digital erasure cannot clear paper. |
| Export failure | Keep source and layers. Offer retry or a single-page PNG. Never overwrite the original. |
| Delete local notebook | Require closed capture and confirmation. Explain source copy, history and layers will be removed. External downloads remain. |

For a judge without hardware, Try sample uses staged camera inputs and a bundled original worksheet in isolated state. Show Replay throughout, permit stepping through occlusion and recovery and offer reset. Keep live and replay timings separate.
