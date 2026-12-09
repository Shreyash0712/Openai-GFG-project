import { useEffect, useRef, useState, type PointerEvent } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowRight,
  Check,
  Undo2,
  Redo2,
  Download,
  Pencil,
  Files,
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
import { request, useRoom, type Grant } from "./session";
import type { openWorksheet } from "./pdf";

import {
  board,
  commit,
  editLayers,
  emptyPage,
  finish,
  liveLayer,
  newBook,
  receive,
  travel,
  type Book,
  type Layer,
} from "./notebook";
import { loadBook, useNotebook } from "./storage";
import { downloadPage, Handles, Ink, Inspector } from "./ink";

type Worksheet = Awaited<ReturnType<typeof openWorksheet>>;
const patches = {
  "Full writing area": [0, 0, 1, 1],
  "Left half": [0, 0, 0.5, 1],
  "Right half": [0.5, 0, 0.5, 1],
  "Top half": [0, 0, 1, 0.5],
  "Bottom half": [0, 0.5, 1, 0.5],
};

export function Studio() {
  const store = useNotebook();
  const { book, update, current, ready, dirty, failure, saved } = store;
  const [selected, selectLayer] = useState("");
  const [erase, setErase] = useState(false);
  const [preview, setPreview] = useState<Box | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [interrupted, setInterrupted] = useState("");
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
  const zoom = book.zoom;
  const setZoom = (value: number | null) => update((b) => ({ ...b, zoom: value, scroll: [0, 0] }));
  const [scale, setScale] = useState(0.6);
  const [arming, setArming] = useState(false);
  const wasDetached = useRef(false);
  const pendingArm = useRef(false);
  const awaitingArm = useRef(false);
  const sheet = book.pages[book.page];
  const live = book.active && liveLayer(book.active);
  const layers = live ? [...sheet.layers, live] : sheet.layers;
  const chosen = sheet.layers.find((l) => l.id === selected);
  const viewport = useRef<HTMLDivElement>(null),
    background = useRef<HTMLDivElement>(null),
    file = useRef<HTMLInputElement>(null);
  const start = useRef<Point | null>(null);
  function clearSelection() {
    selectLayer("");
    setErase(false);
    setPreview(null);
  }
  function disconnected() {
    if (current.current.active) {
      update((b) => finish(b, true));
      setInterrupted("Capture interrupted. Check the last saved ink and start a new answer.");
    }
    sessionStorage.removeItem("paperpilot.host");
    sessionStorage.removeItem("paperpilot.boundBook");
    setGrant(null);
    setInvite("");
    setArming(false);
    pendingArm.current = false;
    awaitingArm.current = false;
  }
  const { state, send, error, setError } = useRoom(
    grant,
    (msg, blob) => {
      if (msg.type === "mask" && blob) update((b) => receive(b, msg, blob));
      if (msg.type === "error" && awaitingArm.current) {
        awaitingArm.current = false;
        pendingArm.current = false;
        setArming(false);
        update((b) => finish(b, true));
      }
      if (msg.type !== "state") return;
      const active = current.current.active;
      if (msg.group && active?.group === msg.group && active.calibration === msg.calibration) {
        awaitingArm.current = false;
        pendingArm.current = false;
        setArming(false);
        if (msg.state === "detached") wasDetached.current = true;
        if (msg.baseline && !active.baseline)
          update((b) => (b.active ? { ...b, active: { ...b.active, baseline: msg.baseline } } : b));
      } else if (!msg.group && active && !pendingArm.current) {
        awaitingArm.current = false;
        setArming(false);
        const incomplete = wasDetached.current || !msg.calibration;
        update((b) => finish(b, incomplete));
        if (incomplete) setInterrupted("Interrupted answer retained. Check it before continuing.");
        wasDetached.current = false;
        clearSelection();
      }
    },
    disconnected,
    true,
  );
  const locked = !!book.active || !!state?.group || arming || busy || !loaded || !!failure;
  const mismatched =
    !!state?.group &&
    (state.group !== book.active?.group ||
      state.calibration !== book.active?.calibration ||
      state.rev < (book.active?.rev || 0) ||
      (!!book.active?.baseline && book.active.baseline !== state.baseline));
  useEffect(() => {
    if (!ready) return;
    const raw = sessionStorage.getItem("paperpilot.host");
    if (raw) setGrant(JSON.parse(raw));
  }, [ready]);
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    setLoaded(false);
    clearSelection();
    setSelecting(false);
    void (async () => {
      try {
        const next = book.pdf ? await (await import("./pdf")).openWorksheet(book.pdf) : null;
        if (cancelled) return;
        setPdf(next);
        setBox(next?.bounds || board);
        setLoaded(true);
      } catch (e) {
        if (!cancelled) setError(String(e));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ready, book.id]);
  useEffect(() => {
    const a = saved?.active;
    if (
      a &&
      state?.group === a.group &&
      state.calibration === a.calibration &&
      state.baseline === a.baseline &&
      a.rev > state.savedRev &&
      !mismatched
    )
      send({ type: "saved", group: a.group, rev: a.rev });
  }, [saved, state]);
  useEffect(() => {
    if (
      (failure || mismatched) &&
      state?.group &&
      ["live", "reference", "hold"].includes(state.state)
    )
      send({ type: "pause", group: state.group });
  }, [failure, mismatched, state]);
  useEffect(() => {
    if (!loaded || !viewport.current) return;
    const [left, top] = current.current.scroll;
    viewport.current.scrollTo(left, top);
  }, [loaded, book.id, book.page, zoom]);
  useEffect(() => {
    if (
      !pendingArm.current ||
      !saved?.active ||
      saved.active.group !== current.current.active?.group
    )
      return;
    const a = saved.active;
    pendingArm.current = false;
    awaitingArm.current = true;
    if (!send({ type: "arm", group: a.group, calibration: a.calibration, patch: a.patch })) {
      awaitingArm.current = false;
      setArming(false);
      update((b) => finish(b, true));
      setError("Could not start capture. Check the connection.");
    }
  }, [saved]);
  function changeLayer(label: string, next: Layer | null) {
    if (locked || !chosen) return;
    update((b) =>
      editLayers(
        b,
        label,
        sheet.layers.flatMap((l) => (l.id === chosen.id ? (next ? [next] : []) : [l])),
      ),
    );
    if (!next) clearSelection();
  }
  function history(undo: boolean) {
    if (locked) return;
    clearSelection();
    update((b) => travel(b, undo));
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        locked ||
        !(e.ctrlKey || e.metaKey) ||
        (e.target as HTMLElement).closest("input,select,textarea,[contenteditable]")
      )
        return;
      const k = e.key.toLowerCase();
      if (k !== "z" && k !== "y") return;
      e.preventDefault();
      history(k === "z" && !e.shiftKey);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const size = state?.size;
  const patch = size && patches[source].map((v, i) => Math.floor(v * size[i % 2]));
  const footprint = book.active?.box ?? (patch ? fit([patch[2], patch[3]], box) : null);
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
      if (!grant) {
        const credentials = { room: result.room, token: result.host };
        sessionStorage.setItem("paperpilot.host", JSON.stringify(credentials));
        sessionStorage.setItem("paperpilot.boundBook", current.current.id);
        setGrant(credentials);
      }
      setInvite(
        location.origin + "/join#room=" + (grant?.room || result.room) + "&invite=" + result.invite,
      );
      setCopied(false);
      setTtl(result.inviteTtlSec);
    });
  }
  function switchBook(next: Book) {
    if (locked || dirty) return;
    store.select(next);
    if (grant) sessionStorage.setItem("paperpilot.boundBook", next.id);
    setInterrupted("");
  }
  function arm() {
    if (locked || !state?.calibration || !footprint || !patch) return;
    clearSelection();
    setInterrupted("");
    pendingArm.current = true;
    setArming(true);
    const active = {
      group: crypto.randomUUID(),
      box: footprint,
      calibration: state.calibration,
      rev: 0,
      mask: null,
      pageId: sheet.id,
      baseline: null,
      patch,
    };
    update((b) => ({ ...b, active }));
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
    state?.state === "finishing"
      ? "Finishing · Saving ink"
      : state?.state === "detached"
        ? "Phone disconnected"
        : state?.state === "live"
          ? state.hasInk
            ? "Live · Ink detected"
            : "Ready · Write now"
          : state?.state === "verify"
            ? "Check sheet · Uploads stopped"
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
          <span className="saveState" aria-live="polite">
            {failure ? "Unsaved" : !ready ? "Opening…" : dirty ? "Saving…" : "Saved on this device"}
          </span>
          <button
            disabled={!loaded || busy}
            onClick={() => action(() => downloadPage(page, layers, pdf?.canvas))}
          >
            <Download />
            Save PNG
          </button>
          {grant && (
            <button
              disabled={busy}
              onClick={() =>
                action(async () => {
                  if (
                    book.active &&
                    !confirm("End capture and keep the last available ink as interrupted?")
                  )
                    return;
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
        {!locked && sheet.layers.length > 0 && (
          <section className="editor">
            <h2>
              <Pencil /> Edit answers
            </h2>
            <label>
              Selected answer
              <select
                value={chosen?.id || ""}
                onChange={(e) => {
                  clearSelection();
                  selectLayer(e.target.value);
                  setSelecting(false);
                }}
              >
                <option value="">Choose an answer</option>
                {sheet.layers.map((l, i) => (
                  <option key={l.id} value={l.id}>
                    Answer {i + 1}
                    {l.incomplete ? " · Interrupted" : ""}
                  </option>
                ))}
              </select>
            </label>
            {chosen && (
              <Inspector
                key={chosen.id}
                layer={chosen}
                page={page}
                erase={erase}
                toggle={() => setErase(!erase)}
                change={changeLayer}
              />
            )}
          </section>
        )}
        <section>
          <h2>Notebooks</h2>
          <label>
            Open on this device
            <select
              value={book.id}
              disabled={locked || dirty}
              onChange={(e) => {
                const id = e.target.value;
                void action(async () => {
                  const next = await loadBook(id);
                  if (!next) throw Error("Notebook unavailable. Reload this tab.");
                  switchBook(next);
                });
              }}
            >
              {store.titles.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} · {t.id.slice(0, 4)}
                </option>
              ))}
            </select>
          </label>
          <button
            className={!pdf ? "choice selected" : "choice"}
            disabled={locked || dirty}
            onClick={() => switchBook(newBook())}
          >
            <Presentation />
            New whiteboard{!pdf && <Check />}
          </button>
          <button
            className={pdf ? "choice selected" : "choice"}
            disabled={locked || dirty}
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
                  await openWorksheet(chosen);
                  switchBook(newBook(chosen));
                });
            }}
          />
          <details>
            <summary>Manage notebook</summary>
            <label>
              Notebook name
              <input
                key={book.id}
                disabled={locked}
                defaultValue={book.title}
                maxLength={100}
                onBlur={(e) => {
                  const title = e.target.value.trim();
                  if (title && title !== book.title) update((b) => ({ ...b, title }));
                }}
              />
            </label>
            <p>
              <small>
                Stored in this browser. Clearing site data removes notebooks. PDFs stay local and
                open on the first upright page.
              </small>
            </p>
            <button
              className="danger"
              disabled={locked || dirty}
              onClick={() => {
                if (
                  confirm(
                    "Delete this notebook, its pages and history from this browser? Downloaded copies remain.",
                  )
                )
                  void action(async () => {
                    await store.remove();
                    if (grant) sessionStorage.setItem("paperpilot.boundBook", current.current.id);
                  });
              }}
            >
              Delete notebook
            </button>
          </details>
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
          {state?.state === "paused" && (
            <small>Keep the same sheet. Visible marks can appear when you resume.</small>
          )}
          {state?.calibration && (
            <label>
              {book.active ? "Active paper area" : "Paper to capture"}
              {book.active ? (
                <small className="activeArea">
                  {
                    Object.entries(patches).find(
                      ([, v]) =>
                        size &&
                        v.every((n, i) => Math.floor(n * size[i % 2]) === book.active!.patch[i]),
                    )?.[0]
                  }
                </small>
              ) : (
                <select
                  disabled={locked}
                  value={source}
                  onChange={(event) => setSource(event.target.value as keyof typeof patches)}
                >
                  {Object.keys(patches).map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              )}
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
          {state?.state === "verify" && (
            <button onClick={() => send({ type: "sameSheet", group: state.group })}>
              Same sheet and orientation
            </button>
          )}
          {state?.group && ["live", "paused", "reference", "hold"].includes(state.state) && (
            <button
              disabled={!!failure || mismatched}
              onClick={() =>
                send({ type: state.state === "paused" ? "resume" : "pause", group: state.group })
              }
            >
              {state.state === "paused" ? "Resume ink" : "Pause ink"}
            </button>
          )}
          {state?.group && (
            <button
              disabled={state.state === "finishing" || !!failure || mismatched}
              onClick={() => send({ type: "finish", group: state.group })}
            >
              Finish ink
            </button>
          )}
          {!state?.paired && !book.active && (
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
            onClick={() => {
              clearSelection();
              setSelecting(!selecting);
            }}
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
          <h1>{book.title}</h1>
          <div className="row history">
            <button
              disabled={locked || !book.past.length}
              title={"Undo " + (book.past.at(-1)?.label || "")}
              onClick={() => history(true)}
            >
              <Undo2 />
              Undo
            </button>
            <button
              disabled={locked || !book.future.length}
              title={"Redo " + (book.future.at(-1)?.label || "")}
              onClick={() => history(false)}
            >
              <Redo2 />
              Redo
            </button>
          </div>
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
        {!pdf && (
          <nav className="pages" aria-label="Whiteboard pages">
            <Files aria-hidden="true" />
            {book.pages.map((p, i) => (
              <button
                key={p.id}
                aria-label={"Page " + (i + 1)}
                aria-current={i === book.page ? "page" : undefined}
                disabled={locked}
                onClick={() => {
                  clearSelection();
                  setSelecting(false);
                  setBox(page);
                  update((b) => ({ ...b, page: i, scroll: [0, 0] }));
                }}
              >
                <span className="mini">
                  {p.layers.map((l) => (
                    <Ink key={l.id} layer={l} page={board} thumb />
                  ))}
                </span>
                {i + 1}
              </button>
            ))}
            <button
              disabled={locked}
              onClick={() => {
                clearSelection();
                setSelecting(false);
                setBox(board);
                update((b) => ({
                  ...commit(b, "add page", [...b.pages, emptyPage()], b.pages.length),
                  scroll: [0, 0],
                }));
              }}
            >
              <Plus />
              Add page
            </button>
          </nav>
        )}
        {error && <p role="alert">{error}</p>}
        {layers.some((l) => l.incomplete) && !interrupted && (
          <p className="notice">This page contains interrupted ink. Check for missing marks.</p>
        )}
        {interrupted && <p className="notice">{interrupted}</p>}
        {failure && (
          <div role="alert" className="notice">
            {failure} Keep this tab open. Save a PNG before reloading.
            <button onClick={store.retry}>Retry save</button>
            <button
              onClick={() => {
                if (
                  confirm(
                    "Discard unsaved changes and reopen the last saved copy? Download a PNG first if needed.",
                  )
                ) {
                  store.abandon();
                  location.reload();
                }
              }}
            >
              Discard unsaved changes
            </button>
          </div>
        )}
        {mismatched && (
          <p role="alert">
            The room and notebook disagree. Save a PNG and end the room before starting again.
          </p>
        )}
        {book.active && !grant && loaded && (
          <div className="notice">
            This answer was left open. Check that the original tab is closed.
            <button onClick={() => update((b) => finish(b, true))}>Keep as interrupted</button>
          </div>
        )}
        <div
          className="viewport"
          ref={viewport}
          tabIndex={0}
          aria-label="Page view"
          onScroll={(e) => {
            const { scrollLeft, scrollTop } = e.currentTarget;
            if (loaded && (scrollLeft !== book.scroll[0] || scrollTop !== book.scroll[1]))
              update((b) => ({ ...b, scroll: [scrollLeft, scrollTop] }));
          }}
        >
          <div
            className={"page " + (selecting ? "selecting" : "")}
            style={{ width: page.width * factor, height: page.height * factor }}
            role="group"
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
            {!pdf && !grant && !layers.length && !selecting && box === page && (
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
            {footprint && !chosen && <div className="footprint" style={percent(footprint, page)} />}
            {layers.map((layer) => (
              <Ink
                key={layer.id}
                layer={preview && chosen?.id === layer.id ? { ...layer, box: preview } : layer}
                page={page}
              />
            ))}
            {!locked &&
              !selecting &&
              sheet.layers.map((l, i) => (
                <button
                  key={l.id}
                  className="hit"
                  style={percent(l.box, page)}
                  aria-label={"Edit answer " + (i + 1)}
                  onClick={() => {
                    clearSelection();
                    selectLayer(l.id);
                    document.querySelector("aside")?.scrollTo(0, 0);
                  }}
                />
              ))}
            {chosen && !locked && !selecting && (
              <Handles
                key={chosen.id}
                layer={chosen}
                page={page}
                erase={erase}
                change={changeLayer}
                preview={setPreview}
              />
            )}
          </div>
        </div>
        <footer>
          <span>
            Page {book.page + 1} of {pdf?.count || book.pages.length} · {layers.length}{" "}
            {layers.length === 1 ? "answer" : "answers"}
          </span>
          {state?.group && <span>{status}</span>}
        </footer>
      </main>
    </div>
  );
}
