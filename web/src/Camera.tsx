import { useEffect, useRef, useState } from "react";
import { Camera as CameraIcon, Square } from "lucide-react";
import { Brand } from "./main";
import { relative, type Point } from "./geometry";
import { envelope, request, useImage, useRoom, type Grant } from "./session";

const corners = ["top left", "top right", "bottom right", "bottom left"];
export function Camera({ invitation }: { invitation: URLSearchParams }) {
  const [grant, setGrant] = useState<Grant | null>(null);
  const [running, setRunning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [points, setPoints] = useState<Point[]>([]);
  const [editing, setEditing] = useState(false);
  const [outline, setOutline] = useState<Point[]>([]);
  const [aspect, setAspect] = useState("");
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<Blob | null>(null);
  const photoUrl = useImage(photo),
    previewUrl = useImage(preview);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const seq = useRef(0),
    pending = useRef(false),
    generation = useRef(0);
  const epoch = useRef(0);
  const { state, send, error, setError } = useRoom(
    grant,
    (msg, image) => {
      // Finish can invalidate a worker before it returns a receipt.
      if (msg.type === "state" && msg.epoch !== epoch.current) {
        epoch.current = msg.epoch;
        pending.current = false;
      }
      if (msg.type === "receipt" || msg.type === "error") pending.current = false;
      if (msg.type === "receipt") setOutline(msg.outline ?? []);
      if (msg.type === "preview" && image) {
        setPreview(image);
        setEditing(false);
      }
    },
    stop,
  );
  useEffect(() => {
    if (state?.state === "frozen") setPoints(state.suggestion);
    if (!state?.sample) {
      setPhoto(null);
      setPreview(null);
      setPoints([]);
    }
    setEditing(false);
  }, [state]);
  useEffect(() => {
    const room = invitation.get("room"),
      invite = invitation.get("invite");
    if (!room || !invite) {
      setError("Scan a fresh invitation from the laptop.");
      return;
    }
    request("/" + encodeURIComponent(room) + "/claim", { invite })
      .then((result) => setGrant({ room, token: result.camera }))
      .catch((e) => setError(e.message));
    const hide = () => {
      if (document.hidden && stream.current) stop();
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", stop);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", stop);
      stop();
    };
  }, []);
  function stop() {
    generation.current++;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
    setRunning(false);
    setGrant(null);
    setPhoto(null);
    setPreview(null);
    setError("Camera stopped. Use a new invitation to reconnect.");
  }
  async function start() {
    if (!isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setError("Open the trusted HTTPS link in Chrome to use your camera.");
      return;
    }
    const version = ++generation.current;
    setStarting(true);
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1440 },
          height: { ideal: 1080 },
        },
      });
      if (version !== generation.current || document.hidden) {
        media.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = media;
      media.getVideoTracks()[0].onended = stop;
      video.current!.srcObject = media;
      await video.current!.play();
      setRunning(true);
      setError("");
    } catch {
      stream.current?.getTracks().forEach((t) => t.stop());
      stream.current = null;
      setError("Allow camera access, close other camera apps and try again.");
    } finally {
      setStarting(false);
    }
  }
  async function capture(freeze: boolean) {
    const source = video.current,
      version = generation.current;
    if (!state || !stream.current || pending.current || !source?.videoWidth) return;
    pending.current = true;
    try {
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 1600 / Math.max(source.videoWidth, source.videoHeight));
      const width = (canvas.width = Math.round(source.videoWidth * scale)),
        height = (canvas.height = Math.round(source.videoHeight * scale));
      canvas.getContext("2d")!.drawImage(source, 0, 0, width, height);
      const jpeg = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.82),
      );
      if (version !== generation.current || epoch.current !== state.epoch) return;
      if (!jpeg || jpeg.size > 1048576) throw Error("Frame too large. Simplify the scene.");
      const binding = freeze
        ? {}
        : { group: state.group, calibration: state.calibration, baseline: state.baseline };
      if (
        !send(
          envelope(
            {
              type: freeze ? "freeze" : "frame",
              epoch: state.epoch,
              seq: ++seq.current,
              width,
              height,
              ...binding,
            },
            jpeg,
          ),
        )
      )
        throw Error("Connection busy. Try again.");
      if (freeze) setPhoto(jpeg);
    } catch (e) {
      pending.current = false;
      setError(String(e));
    }
  }
  useEffect(() => {
    if (!running || !["reference", "live", "hold"].includes(state?.state || "")) return;
    const timer = setInterval(() => void capture(false), 210);
    return () => clearInterval(timer);
  }, [running, state]);
  const stage = state?.state;
  const [cursor, setCursor] = useState<Point>([0.5, 0.5]);
  function mark(point: Point) {
    if (points.length < 4) {
      setPoints([...points, point]);
    } else {
      const distances = points.map(([x, y]) => Math.hypot(x - point[0], y - point[1]));
      const nearest = distances.indexOf(Math.min(...distances));
      setPoints(points.map((old, index) => (index === nearest ? point : old)));
    }
    setError("");
  }
  // Cut a transparent hole in the shade along the registered writing inset.
  const boundary = outline.map(([x, y]) => x * 100 + "% " + y * 100 + "%");
  const cutout = [...boundary, boundary[0]].join(", ");
  return (
    <main className="phone">
      <Brand />
      <h1>Paper camera</h1>
      {error && <p role="alert">{error}</p>}
      {state?.reason && <p role="status">{state.reason}</p>}
      {!running && grant && (
        <>
          <p>
            Draw a dot or a small circle at each corner of your writing area. Point the rear camera
            at the paper.
          </p>
          <p>
            When you freeze the view or start ink, this phone sends camera images to{" "}
            <strong>{location.origin}</strong> for temporary processing. The laptop receives the
            ink. Audio stays off.
          </p>
          <button className="primary" disabled={!state || starting} onClick={start}>
            <CameraIcon />
            Allow camera and processing
          </button>
        </>
      )}
      {running && (
        <div className="row between">
          <strong role="status">
            {stage === "live"
              ? state?.hasInk
                ? "Live · Ink detected"
                : "Live · Write now"
              : stage === "finishing"
                ? "Finishing · Uploads stopped"
                : stage === "reference"
                  ? "Sending · Lift your hand"
                  : stage === "hold"
                    ? "Sending · Checking paper"
                    : stage === "verify"
                      ? "Check sheet · Uploads stopped"
                      : stage === "paused"
                        ? "Paused · Uploads stopped"
                        : stage === "aligned"
                          ? "Aligned · Waiting for Start ink"
                          : "Setting up"}
          </strong>
          <button className="danger" onClick={stop}>
            <Square />
            Stop
          </button>
        </div>
      )}
      {running && stage === "preview" && (
        <p>Frame all four dots with a little space around each.</p>
      )}
      {stage === "aligned" && (
        <p className="instruction">
          On the laptop, choose where to write, lift your hand and click <strong>Start ink</strong>.
          Wait for “Write now”. Anything already on the paper becomes the background.
        </p>
      )}
      {stage === "verify" && (
        <button onClick={() => send({ type: "sameSheet", group: state?.group })}>
          Same sheet and orientation
        </button>
      )}
      {state?.group && stage !== "verify" && stage !== "finishing" && (
        <button
          onClick={() =>
            send({ type: stage === "paused" ? "resume" : "pause", group: state.group })
          }
        >
          {stage === "paused" ? "Resume ink" : "Pause ink"}
        </button>
      )}
      {stage === "paused" && (
        <p>Keep the same sheet. Marks still visible when you resume can appear on the laptop.</p>
      )}
      {stage === "live" && (
        <p>
          {state?.partial ? "Tracking three dots. Reveal the fourth soon. " : ""}
          Write inside the clear area. Lift your hand to reveal new marks.
        </p>
      )}
      {stage === "hold" && !state?.baseline && (
        <p>Keep your hand clear. Wait for “Write now” before writing.</p>
      )}
      <div className="cameraView" hidden={!running || stage === "frozen" || stage === "review"}>
        <video muted playsInline ref={video} />
        {stage === "live" && outline.length === 4 && (
          <div
            className="shade"
            aria-hidden="true"
            style={{ clipPath: "polygon(evenodd, 0 0,100% 0,100% 100%,0 100%,0 0," + cutout + ")" }}
          />
        )}
      </div>
      {running && stage === "preview" && (
        <button className="primary" onClick={() => capture(true)}>
          Freeze view
        </button>
      )}
      {(stage === "frozen" || editing) && (
        <>
          <p>
            {points.length < 4
              ? "Tap clockwise from the writer’s top left. Next, tap the " +
                corners[points.length] +
                "."
              : "Check the four numbered corners. Tap a dot to move the nearest number. Dots 1 and 2 mark the top edge."}
          </p>
          <div
            className="photo"
            tabIndex={0}
            role="application"
            aria-label="Dot selector. Move with arrow keys, press Enter to mark."
            onKeyDown={(e) => {
              if (e.key === "Enter") mark(cursor);
              if (!e.key.startsWith("Arrow")) return;
              e.preventDefault();
              const step = e.shiftKey ? 0.05 : 0.005;
              setCursor([
                Math.min(
                  0.999,
                  Math.max(
                    0,
                    cursor[0] + (e.key === "ArrowRight" ? step : e.key === "ArrowLeft" ? -step : 0),
                  ),
                ),
                Math.min(
                  0.999,
                  Math.max(
                    0,
                    cursor[1] + (e.key === "ArrowDown" ? step : e.key === "ArrowUp" ? -step : 0),
                  ),
                ),
              ]);
            }}
            onClick={(e) =>
              mark(relative(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect()))
            }
          >
            {photoUrl && <img src={photoUrl} alt="Frozen paper" />}
            <i style={{ left: cursor[0] * 100 + "%", top: cursor[1] * 100 + "%" }} />
            {points.map(([x, y], i) => (
              <b key={i} style={{ left: x * 100 + "%", top: y * 100 + "%" }}>
                {i + 1}
              </b>
            ))}
          </div>
          <div className="row">
            {points.length === 4 && <button onClick={() => setPoints([])}>Tap all four</button>}
            <button disabled={!points.length} onClick={() => setPoints(points.slice(0, -1))}>
              Undo tap
            </button>
            <button
              className="primary"
              disabled={points.length !== 4}
              onClick={() =>
                send({
                  type: "calibrate",
                  sample: state?.sample,
                  points,
                  aspect: aspect ? Number(aspect) : null,
                })
              }
            >
              Check alignment
            </button>
          </div>
          <label>
            Width ÷ height (optional)
            <input
              type="number"
              min=".5"
              max="2"
              step=".01"
              placeholder="Automatic"
              value={aspect}
              onChange={(e) => setAspect(e.target.value)}
            />
          </label>
        </>
      )}
      {stage === "review" && !editing && (
        <>
          <p>Check that the writing area below is upright. Its edges exclude the four dots.</p>
          {previewUrl && <img src={previewUrl} alt="Aligned writing area" />}
          <button
            className="primary"
            onClick={() => send({ type: "confirm", sample: state?.sample })}
          >
            Confirm orientation
          </button>
          <button onClick={() => setEditing(true)}>Adjust corners</button>
        </>
      )}
      {running && !state?.group && stage !== "preview" && (
        <div className="row">
          <button onClick={() => send({ type: "retake" })}>Retake</button>
        </div>
      )}
    </main>
  );
}
