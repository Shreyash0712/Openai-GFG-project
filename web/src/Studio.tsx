import { useEffect, useRef, useState, type PointerEvent } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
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
import type { Worksheet, WorksheetView } from "./pdf";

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
  withWorksheetPages,
  type Book,
  type Layer,
} from "./notebook";
import { loadBook, useNotebook } from "./storage";
import { downloadPage, Handles, Ink, Inspector } from "./ink";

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
  const [interrupted, setInterrupted] = useState("");
  const [source, setSource] = useState<keyof typeof patches>("Full writing area");
  const [grant, setGrant] = useState<Grant | null>(null);
  const [invite, setInvite] = useState("");
  const [ttl, setTtl] = useState(0);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [worksheet, setWorksheet] = useState<{ id: string; pdf: Worksheet } | null>(null);
  const pdf = worksheet?.id === book.id ? worksheet.pdf : null;
  const [rendered, setRendered] = useState<{ pdf: Worksheet; page: number; view: WorksheetView } | null>(null);
  const worksheetView = rendered?.pdf === pdf && rendered.page === book.page ? rendered.view : null;
  const page = pdf?.pages[book.page].bounds ?? board;
  const loaded = ready && (!book.pdf || !!worksheetView);
  const [pdfError, setPdfError] = useState("");
  const [loadAttempt, retryPdf] = useState(0);
  const [target, setTarget] = useState<{ pageId: string; box: Box } | null>(null);
  const [setupOpen, setSetupOpen] = useState(false);
  const [presenting, setPresenting] = useState(false);
  const presentButton = useRef<HTMLButtonElement>(null);
  const exitButton = useRef<HTMLButtonElement>(null);
  const pageInput = useRef<HTMLInputElement>(null);
  const presentationFocus = useRef(false);
  const pendingPage = useRef<number | null>(null);
  const [selecting, setSelecting] = useState(false);
  const zoom = book.zoom;
  const setZoom = (value: number | null) => update((b) => ({ ...b, zoom: value, scroll: [0, 0] }));
  const [scale, setScale] = useState(0.6);
  const [arming, setArming] = useState(false);
  const wasDetached = useRef(false);
  const pendingArm = useRef(false);
  const awaitingArm = useRef(false);
  const sheet = book.pages[book.page];
  const box = target?.pageId === sheet.id ? target.box : page;
  const setBox = (box: Box) => setTarget({ pageId: sheet.id, box });
  const live = book.active && liveLayer(book.active);
  const layers = live ? [...sheet.layers, live] : sheet.layers;
  const hasInterruptedInk = sheet.layers.some((layer) => layer.incomplete);
  const chosen = sheet.layers.find((l) => l.id === selected);
  const viewport = useRef<HTMLDivElement>(null),
    setup = useRef<HTMLElement>(null),
    background = useRef<HTMLDivElement>(null),
    textLayer = useRef<HTMLDivElement>(null),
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
    pendingPage.current = null;
  }
  const { state, send, error, setError } = useRoom(
    grant,
    (msg, blob) => {
      if (msg.type === "mask" && blob) update((b) => receive(b, msg, blob));
      if (msg.type === "error") {
        pendingPage.current = null;
        if (awaitingArm.current) {
          awaitingArm.current = false;
          pendingArm.current = false;
          setArming(false);
          update((b) => finish(b, true));
        }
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
  const libraryLocked = !!book.active || !!state?.group || arming || busy || !ready || !!failure;
  const locked = libraryLocked || !loaded;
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
    const controller = new AbortController();
    setWorksheet(null);
    setRendered(null);
    setPdfError("");
    clearSelection();
    setSelecting(false);
    pendingPage.current = null;
    if (!book.pdf) return;
    const input = book.pdf;
    void (async () => {
      try {
        const next = await (await import("./pdf")).openWorksheet(input, controller.signal);
        if (controller.signal.aborted) return;
        update((b) => withWorksheetPages(b, next.pages.length));
        setWorksheet({ id: book.id, pdf: next });
      } catch (e) {
        if (!controller.signal.aborted) setPdfError(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => controller.abort();
  }, [ready, book.id, book.pdf, loadAttempt]);
  useEffect(() => {
    if (!pdf) return;
    const controller = new AbortController();
    setPdfError("");
    setRendered(null);
    clearSelection();
    setSelecting(false);
    const index = book.page;
    void import("./pdf").then(({ renderWorksheetPage }) =>
      renderWorksheetPage(pdf, index, controller.signal),
    ).then((view) => {
      if (!controller.signal.aborted) setRendered({ pdf, page: index, view });
    }).catch((e) => {
      if (!controller.signal.aborted)
        setPdfError("Could not render this page. " + (e instanceof Error ? e.message : String(e)));
    });
    return () => controller.abort();
  }, [pdf, book.page]);
  useEffect(() => {
    if (pageInput.current) pageInput.current.value = String(book.page + 1);
  }, [pdf, book.page]);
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
    const [left, top] = presenting ? [0, 0] : current.current.scroll;
    viewport.current.scrollTo(left, top);
  }, [loaded, book.id, book.page, zoom, presenting]);
  useEffect(() => {
    if (presenting) exitButton.current?.focus();
    else if (presentationFocus.current) {
      presentationFocus.current = false;
      presentButton.current?.focus();
    }
  }, [presenting]);
  useEffect(() => {
    const next = pendingPage.current;
    if (next === null || book.active || state?.group || dirty || failure) return;
    pendingPage.current = null;
    goToPage(next);
  }, [book.active, state?.group, dirty, failure]);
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
      if (presenting) {
        if (e.key === "Escape") setPresenting(false);
        return;
      }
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
            (element.clientWidth - (presenting ? 16 : 64)) / page.width,
            (element.clientHeight - (presenting ? 16 : 64)) / page.height,
          ),
        ),
      );
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [page, presenting]);
  useEffect(() => {
    background.current?.replaceChildren(...(worksheetView ? [worksheetView.canvas] : []));
    textLayer.current?.replaceChildren(...(worksheetView ? [worksheetView.text] : []));
  }, [worksheetView]);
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
    if (libraryLocked || dirty) return;
    store.select(next);
    if (grant) sessionStorage.setItem("paperpilot.boundBook", next.id);
    setInterrupted("");
  }
  function goToPage(next: number) {
    if (next < 0 || next >= book.pages.length || next === book.page) return;
    clearSelection();
    setSelecting(false);
    setTarget(null);
    setInterrupted("");
    update((b) => ({ ...b, page: next, scroll: [0, 0] }));
  }
  function navigatePdf(next: number) {
    if (!pdf || next === book.page || next < 0 || next >= pdf.pages.length) return;
    if (!book.active && !state?.group) {
      goToPage(next);
      return;
    }
    if (!state?.group || mismatched || pendingPage.current !== null) return;
    if (confirm("Finish and save this answer before changing pages?")) {
      if (send({ type: "finish", group: state.group })) pendingPage.current = next;
    }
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
  const factor = presenting ? scale : (zoom ?? scale);
  const pdfNavigationLocked = busy || arming || !!failure || mismatched ||
    (!!book.active && !state?.group) || state?.state === "finishing";
  const exportWarning = dirty || book.active || book.pages.some((p) =>
    p.layers.some((layer) => layer.incomplete),
  );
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
    <div className={presenting ? "studio presenting" : "studio"}>
      <header>
        <Brand />
        <button
          className="mobileSetupToggle"
          aria-expanded={setupOpen}
          aria-controls="studio-setup"
          onClick={() => setSetupOpen(!setupOpen)}
        >
          {setupOpen ? "Hide setup" : "Show setup"}
        </button>
        <div className="row">
          <span className="saveState" aria-live="polite">
            {failure ? "Unsaved" : !ready ? "Opening…" : dirty ? "Saving…" : "Saved on this device"}
          </span>
          <button
            disabled={!loaded || busy}
            onClick={() => {
              if (
                (dirty || book.active || hasInterruptedInk) &&
                !confirm(
                  "This page may contain unsaved changes or incomplete ink. Save its current contents as a PNG?",
                )
              )
                return;
              void action(() => downloadPage(page, layers, worksheetView?.canvas));
            }}
          >
            <Download />
            Save PNG
          </button>
          <button
            disabled={!loaded || busy}
            onClick={() => {
              if (
                exportWarning &&
                !confirm("This notebook may contain unsaved changes or incomplete ink. Export its current pages?")
              ) return;
              const snapshot = current.current;
              void action(async () => {
                try {
                  if (pdf) await (await import("./pdf")).worksheetCopy(snapshot, pdf);
                  else await (await import("./pdfExport")).boardCopy(snapshot);
                } catch (e) {
                  throw Error("PDF export failed. Try again or use Save PNG. " +
                    (e instanceof Error ? e.message : String(e)));
                }
              });
            }}
          >
            <Download />
            {book.pdf ? "Export annotated PDF" : "Export board PDF"}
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
      <aside id="studio-setup" ref={setup} aria-label="Setup" className={setupOpen ? "setupOpen" : ""}>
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
              disabled={libraryLocked || dirty}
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
            className={!book.pdf ? "choice selected" : "choice"}
            disabled={libraryLocked || dirty}
            onClick={() => switchBook(newBook())}
          >
            <Presentation />
            New whiteboard{!book.pdf && <Check />}
          </button>
          <button
            className={book.pdf ? "choice selected" : "choice"}
            disabled={libraryLocked || dirty}
            onClick={() => file.current?.click()}
          >
            <FileText />
            Open PDF{book.pdf && <Check />}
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
              if (chosen && !libraryLocked && !dirty)
                void action(async () => {
                  const controller = new AbortController();
                  try {
                    const { openWorksheet, renderWorksheetPage } = await import("./pdf");
                    const opened = await openWorksheet(chosen, controller.signal);
                    await renderWorksheetPage(opened, 0, controller.signal);
                    switchBook(newBook(chosen, opened.pages.length));
                  } finally {
                    controller.abort();
                  }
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
                Stored in this browser. Clearing site data removes notebooks. PDF exports include
                the visible ink. Open the notebook to edit answers again.
              </small>
            </p>
            <button
              className="danger"
              disabled={libraryLocked || dirty}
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
          {book.active && <small>Finish the current answer before choosing another area.</small>}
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
            <button
              ref={presentButton}
              disabled={!loaded || busy}
              onClick={() => {
                presentationFocus.current = true;
                setSelecting(false);
                setPresenting(true);
              }}
            >
              <Presentation />
              Present
            </button>
          </div>
        </div>
        {presenting && (
          <div className="presentationBar">
            <button ref={exitButton} onClick={() => setPresenting(false)}>Exit presentation</button>
            {state?.group && <span role="status">{status}</span>}
          </div>
        )}
        {pdf && (
          <nav className="pages pdfPages" aria-label="PDF pages">
            <button
              aria-label="Previous PDF page"
              disabled={pdfNavigationLocked || book.page === 0}
              onClick={() => navigatePdf(book.page - 1)}
            >
              <ChevronLeft />
            </button>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                navigatePdf(Number(new FormData(e.currentTarget).get("page")) - 1);
              }}
            >
              <label>
                PDF page
                <input ref={pageInput} name="page" type="number" min={1} max={pdf.pages.length} step={1}
                  required defaultValue={book.page + 1} disabled={pdfNavigationLocked} />
              </label>
              <button disabled={pdfNavigationLocked}>Go</button>
            </form>
            <span aria-live="polite">Page {book.page + 1} of {pdf.pages.length}</span>
            <button
              aria-label="Next PDF page"
              disabled={pdfNavigationLocked || book.page + 1 === pdf.pages.length}
              onClick={() => navigatePdf(book.page + 1)}
            >
              <ChevronRight />
            </button>
          </nav>
        )}
        {!book.pdf && (
          <nav className="pages" aria-label="Whiteboard pages">
            <Files aria-hidden="true" />
            {book.pages.map((p, i) => (
              <button
                key={p.id}
                aria-label={"Page " + (i + 1)}
                aria-current={i === book.page ? "page" : undefined}
                disabled={locked}
                onClick={() => goToPage(i)}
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
                  setTarget(null);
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
        {book.pdf && !loaded && !pdfError && <p className="notice" aria-live="polite">Opening PDF page…</p>}
        {pdfError && (
          <div role="alert" className="notice">
            {pdfError}
            <button disabled={busy} onClick={() => retryPdf((n) => n + 1)}>Retry PDF</button>
          </div>
        )}
        {hasInterruptedInk && !interrupted && (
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
            if (loaded && !presenting && (scrollLeft !== book.scroll[0] || scrollTop !== book.scroll[1]))
              update((b) => ({ ...b, scroll: [scrollLeft, scrollTop] }));
          }}
        >
          {loaded && <div
            className={"page " + (selecting ? "selecting" : "")}
            style={{ width: page.width * factor, height: page.height * factor }}
            role="group"
            aria-label={book.pdf ? "Worksheet page with ink" : "Whiteboard with ink"}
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
            <div className="pdfText" ref={textLayer} style={{ transform: `scale(${factor})` }} />
            {!book.pdf && !presenting && !grant && !layers.length && !selecting && box === page && (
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
            {!presenting && (selecting || box !== page) && <div className="target" style={percent(box, page)} />}
            {!presenting && footprint && !chosen && <div className="footprint" style={percent(footprint, page)} />}
            {layers.map((layer) => (
              <Ink
                key={layer.id}
                layer={preview && chosen?.id === layer.id ? { ...layer, box: preview } : layer}
                page={page}
              />
            ))}
            {!presenting && !locked &&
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
                    if (matchMedia("(max-width: 760px)").matches) {
                      setSetupOpen(true);
                      requestAnimationFrame(() => setup.current?.scrollIntoView({ block: "start" }));
                    } else {
                      setup.current?.scrollTo(0, 0);
                    }
                  }}
                />
              ))}
            {!presenting && chosen && !locked && !selecting && (
              <Handles
                key={chosen.id}
                layer={chosen}
                page={page}
                erase={erase}
                change={changeLayer}
                preview={setPreview}
              />
            )}
          </div>}
        </div>
        <footer>
          <span>
            Page {book.page + 1} of {book.pages.length} · {layers.length}{" "}
            {layers.length === 1 ? "answer" : "answers"}
          </span>
          {state?.group && <span>{status}</span>}
        </footer>
      </main>
    </div>
  );
}
