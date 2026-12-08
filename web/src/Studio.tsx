import { useEffect, useRef, useState, type PointerEvent } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowRight,
  Check,
  Copy,
  FileText,
  Maximize,
  Minus,
  Plus,
  Presentation,
  Scan,
  Smartphone,
  SquareDashed,
  Unplug,
} from "lucide-react";
import { Brand } from "./main";
import { fit, percent, relative, type Box, type Point } from "./geometry";
import { request, useImage, useRoom, type Grant } from "./session";
import type { openWorksheet } from "./pdf";

const board = { x: 0, y: 0, width: 900, height: 1200 };
type Worksheet = Awaited<ReturnType<typeof openWorksheet>>;
type Binding = { group: string; box: Box; calibration: string; rev: number };
type Layer = { mask: Blob; box: Box };
const patches = {
  "Full writing area": [0, 0, 1, 1],
  "Left half": [0, 0, 0.5, 1],
  "Right half": [0.5, 0, 0.5, 1],
  "Top half": [0, 0, 1, 0.5],
  "Bottom half": [0, 0.5, 1, 0.5],
};

function FinishedInk({ layer, page }: { layer: Layer; page: Box }) {
  const image = useImage(layer.mask);
  return image ? <img className="ink" src={image} alt="Finished ink" style={percent(layer.box, page)} /> : null;
}

export function Studio() {
  const [finished, setFinished] = useState<Layer[]>([]);
  const [source, setSource] = useState<keyof typeof patches>("Full writing area");
  const [grant, setGrant] = useState<Grant | null>(null);
  const [invite, setInvite] = useState("");
  const [ttl, setTtl] = useState(0);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pdf, setPdf] = useState<Worksheet | null>(null);
  const page = pdf?.bounds || board;
  const [box, setBox] = useState<Box>(board);
  const [selecting, setSelecting] = useState(false);
  const [zoom, setZoom] = useState<number | null>(null);
  const [scale, setScale] = useState(0.6);
  const [mask, setMask] = useState<Blob | null>(null);
  const [placed, setPlaced] = useState<Box | null>(null);
  const [arming, setArming] = useState(false);
  const image = useImage(mask);
  const binding = useRef<Binding | null>(null);
  const viewport = useRef<HTMLDivElement>(null),
    background = useRef<HTMLDivElement>(null),
    file = useRef<HTMLInputElement>(null);
  const start = useRef<Point | null>(null);
  function disconnected() {
    binding.current = null;
    setGrant(null);
    setInvite("");
    setArming(false);
  }
  const { state, send, error, setError } = useRoom(
    grant,
    (msg, blob) => {
      if (msg.type === "state" || msg.type === "error") setArming(false);
      const active = binding.current;
      if (
        msg.type === "mask" &&
        blob &&
        active &&
        msg.group === active.group &&
        msg.calibration === active.calibration &&
        msg.rev > active.rev
      ) {
        active.rev = msg.rev;
        setPlaced(active.box);
        setMask(blob);
      }
      if (msg.type === "state" && !msg.group) binding.current = null;
    },
    disconnected,
  );
  const locked = !!state?.group || arming || busy;
  const size = state?.size;
  const patch = size && patches[source].map((v, i) => Math.floor(v * size[i % 2]));
  const footprint = patch ? fit([patch[2], patch[3]], box) : null;
  useEffect(() => {
    const element = viewport.current!;
    const observer = new ResizeObserver(() => {
      setScale(
        Math.max(
          0.1,
          Math.min(
            (element.clientWidth - 64) / page.width,
            (element.clientHeight - 64) / page.height,
          ),
        ),
      );
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [page]);
  useEffect(() => {
    background.current?.replaceChildren(...(pdf ? [pdf.canvas] : []));
  }, [pdf]);
  useEffect(() => {
    if (!invite) return;
    const end = Date.now() + 120000;
    const timer = setInterval(() => setTtl(Math.max(0, Math.ceil((end - Date.now()) / 1000))), 500);
    return () => clearInterval(timer);
  }, [invite]);
  useEffect(() => {
    if (state?.paired) setInvite("");
  }, [state?.paired]);
  async function action(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Try again.");
    } finally {
      setBusy(false);
    }
  }
  function pair() {
    void action(async () => {
      const result = grant
        ? await request("/" + grant.room + "/invites", {}, grant.token)
        : await request("", { mode: "live" });
      if (!grant) setGrant({ room: result.room, token: result.host });
      setInvite(
        location.origin + "/join#room=" + (grant?.room || result.room) + "&invite=" + result.invite,
      );
      setCopied(false);
      setTtl(result.inviteTtlSec);
    });
  }
  function replace() {
    if ((mask || finished.length) && !confirm("Clear the current ink? This temporary session has no saved copy."))
      return false;
    setFinished([]);
    setMask(null);
    setPlaced(null);
    return true;
  }
  function change(next: Worksheet | null) {
    if (!replace()) return;
    setPdf(next);
    setBox(next?.bounds || board);
    setSelecting(false);
    setZoom(null);
  }
  function arm() {
    if (!state?.calibration || !footprint) return;
    const group = crypto.randomUUID();
    if (!send({ type: "arm", group, calibration: state.calibration,
      ...(source === "Full writing area" ? {} : { patch }) })) return;
    if (mask && placed) setFinished([...finished, { mask, box: placed }]);
    setMask(null);
    setPlaced(null);
    binding.current = { group, box: footprint, calibration: state.calibration, rev: 0 };
    setArming(true);
  }
  function pointer(e: PointerEvent<HTMLDivElement>) {
    return relative(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
  }
  function draw(e: PointerEvent<HTMLDivElement>) {
    if (!start.current || locked || !selecting) return;
    const [a, b] = start.current,
      [x, y] = pointer(e);
    const width = Math.abs(x - a) * page.width,
      height = Math.abs(y - b) * page.height;
    if (Math.min(width, height) >= 4)
      setBox({ x: Math.min(x, a) * page.width, y: Math.min(y, b) * page.height, width, height });
  }
  const factor = zoom ?? scale;
  const status =
    state?.state === "live"
      ? state.hasInk
        ? "Live · Ink detected"
        : "Ready · Write now"
      : state?.state === "verify" ? "Check sheet · Uploads stopped"
      : state?.state === "paused"
        ? "Paused · Uploads stopped"
      : state?.state === "hold"
        ? "Checking paper · Ink paused"
        : state?.state === "reference"
          ? "Taking a reference…"
          : state?.state === "aligned"
            ? "Paper aligned"
            : state?.connected
              ? "Align dots on your phone"
              : state?.paired
                ? "Connecting phone…"
                : "Phone disconnected";
  return (
    <div className="studio">
      <header>
        <Brand />
        <div className="row">
          <span className="temporary">Temporary session</span>
          {grant && (
            <button
              disabled={busy}
              onClick={() =>
                action(async () => {
                  await request("/" + grant.room, undefined, grant.token, "DELETE");
                  disconnected();
                  setError("");
                })
              }
            >
              End room
            </button>
          )}
        </div>
      </header>
      <aside aria-label="Setup">
        <section>
          <h2>Workspace</h2>
          <button
            className={!pdf ? "choice selected" : "choice"}
            disabled={locked || !pdf}
            onClick={() => change(null)}
          >
            <Presentation />
            New whiteboard{!pdf && <Check />}
          </button>
          <button
            className={pdf ? "choice selected" : "choice"}
            disabled={locked}
            onClick={() => file.current?.click()}
          >
            <FileText />
            Open PDF{pdf && <Check />}
          </button>
          <input
            ref={file}
            type="file"
            accept="application/pdf,.pdf"
            aria-label="Local PDF"
            hidden
            onChange={(e) => {
              const chosen = e.target.files?.[0];
              e.target.value = "";
              if (chosen && !locked)
                void action(async () => {
                  const { openWorksheet } = await import("./pdf");
                  change(await openWorksheet(chosen));
                });
            }}
          />
          <small>PDFs stay on this laptop. Only the first upright page opens.</small>
        </section>
        <section>
          <h2>Phone camera</h2>
          <p
            role="status"
            className={
              "status " + (state?.state === "hold" ? "hold" : state?.connected ? "online" : "")
            }
          >
            {status}
          </p>
          {state?.reason && <p>{state.reason}</p>}
          {state?.partial && <small>Tracking three dots. Reveal the fourth soon.</small>}
          {state?.state === "paused" && <small>Keep the same sheet. Visible marks can appear when you resume.</small>}
          {state?.calibration && (
            <label>
              Paper to capture
              <select disabled={locked} value={source}
                onChange={(event) => setSource(event.target.value as keyof typeof patches)}>
                {Object.keys(patches).map((name) => <option key={name}>{name}</option>)}
              </select>
            </label>
          )}
          {state?.state === "aligned" && (
            <p className="instruction">
              {selecting
                ? "Finish selecting the writing area first."
                : "Lift your hand and click Start ink. The camera will ignore existing marks. Wait for “Write now” before writing."}
            </p>
          )}
          {state?.state === "live" && !state.hasInk && (
            <p>Write a new mark inside the clear area on the phone, then lift your hand.</p>
          )}
          {state?.state === "aligned" && (
            <button className="primary" disabled={locked || selecting} onClick={arm}>
              <Scan />
              Start ink
            </button>
          )}
          {state?.state === "verify" && <button onClick={() => send({ type: "sameSheet", group: state.group })}>Same sheet and orientation</button>}
          {state?.group && state.state !== "verify" && (
            <button onClick={() => send({ type: state.state === "paused" ? "resume" : "pause", group: state.group })}>
              {state.state === "paused" ? "Resume ink" : "Pause ink"}
            </button>
          )}
          {state?.group && (
            <button onClick={() => send({ type: "finish", group: state.group })}>Finish ink</button>
          )}
          {!state?.paired && (
            <>
              {invite && ttl > 0 && (
                <>
                  <div className="qr">
                    <QRCodeSVG
                      value={invite}
                      size={170}
                      marginSize={3}
                      title="Private phone invitation"
                    />
                  </div>
                  <small>Scan privately within {ttl}s.</small>
                  <button
                    disabled={busy}
                    onClick={() =>
                      action(async () => {
                        await navigator.clipboard.writeText(invite);
                        setCopied(true);
                      })
                    }
                  >
                    <Copy />
                    {copied ? "Copied" : "Copy link"}
                  </button>
                </>
              )}
              {invite && !ttl && <p>Invitation expired.</p>}
              <button className={invite && ttl ? "" : "primary"} disabled={busy} onClick={pair}>
                <Smartphone />
                {grant ? "Renew link" : "Pair phone"}
              </button>
              {invite && location.protocol === "http:" && (
                <small>Keep Chrome USB port forwarding on while using this local link.</small>
              )}
            </>
          )}
          {state?.paired && (
            <button
              disabled={busy}
              onClick={() =>
                action(async () => {
                  await request("/" + grant!.room + "/camera", undefined, grant!.token, "DELETE");
                })
              }
            >
              <Unplug />
              Disconnect phone
            </button>
          )}
        </section>
        <section>
          <h2>Ink placement</h2>
          <button
            className="choice"
            disabled={locked}
            onClick={() => {
              setBox(page);
              setSelecting(false);
            }}
          >
            <Maximize />
            Whole page
          </button>
          <button
            className={"choice " + (selecting ? "selected" : "")}
            disabled={locked}
            aria-pressed={selecting}
            onClick={() => setSelecting(!selecting)}
          >
            <SquareDashed />
            {selecting ? "Done selecting" : "Select area"}
          </button>
          {selecting && <small>Drag a box on the page or enter its bounds below.</small>}
          <details>
            <summary>Area coordinates</summary>
            <form
              key={JSON.stringify(box)}
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                const next = {
                  x: Number(data.get("x")),
                  y: Number(data.get("y")),
                  width: Number(data.get("width")),
                  height: Number(data.get("height")),
                };
                if (next.x + next.width > page.width || next.y + next.height > page.height) {
                  setError("Keep the box inside the page.");
                  return;
                }
                setBox(next);
                setError("");
                setSelecting(false);
              }}
            >
              {(["x", "y", "width", "height"] as const).map((k) => (
                <label key={k}>
                  {k}
                  <input
                    name={k}
                    type="number"
                    step="any"
                    min={k === "x" || k === "y" ? 0 : 1}
                    required
                    disabled={locked}
                    defaultValue={box[k]}
                  />
                </label>
              ))}
              <button disabled={locked}>Apply area</button>
            </form>
          </details>
          {footprint && <small>The blue outline shows where the paper fits.</small>}
        </section>
      </aside>
      <main className="work">
        <div className="toolbar">
          <h1>{pdf?.name || "Whiteboard"}</h1>
          <div className="row">
            <button aria-label="Zoom out" onClick={() => setZoom(Math.max(0.1, factor / 1.25))}>
              <Minus />
            </button>
            <span className="zoom">{Math.round(100 * factor)}%</span>
            <button aria-label="Zoom in" onClick={() => setZoom(Math.min(4, factor * 1.25))}>
              <Plus />
            </button>
            <button onClick={() => setZoom(null)}>Fit</button>
          </div>
        </div>
        {error && <p role="alert">{error}</p>}
        <div className="viewport" ref={viewport}>
          <div
            className={"page " + (selecting ? "selecting" : "")}
            style={{ width: page.width * factor, height: page.height * factor }}
            role="img"
            aria-label={pdf ? "Worksheet page with ink" : "Whiteboard with ink"}
            onPointerDown={(e) => {
              if (selecting && !locked) {
                start.current = pointer(e);
                e.currentTarget.setPointerCapture(e.pointerId);
              }
            }}
            onPointerMove={draw}
            onPointerUp={(e) => {
              draw(e);
              if (start.current) setSelecting(false);
              start.current = null;
            }}
            onPointerCancel={() => (start.current = null)}
          >
            <div ref={background} />
            {!pdf && !grant && !mask && !finished.length && !selecting && box === page && (
              <div className="guide">
                <div className="diagram" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                  <i />
                  <em>0.5 + 0.5</em>
                  <ArrowRight />
                </div>
                <h2>Bring your paper to the board</h2>
                <p>
                  Draw four dots or circles around your writing area. Pair your phone and point its
                  rear camera at the paper.
                </p>
              </div>
            )}
            {(selecting || box !== page) && <div className="target" style={percent(box, page)} />}
            {footprint && <div className="footprint" style={percent(footprint, page)} />}
            {finished.map((layer, index) => <FinishedInk key={index} layer={layer} page={page} />)}
            {image && placed && (
              <img className="ink" src={image} alt="Captured ink" style={percent(placed, page)} />
            )}
          </div>
        </div>
        <footer>
          <span>Page 1 of {pdf?.count || 1} · Unsaved</span>
          {state?.group && <span>{status}</span>}
        </footer>
      </main>
    </div>
  );
}
