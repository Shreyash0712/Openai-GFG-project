import { useEffect, useRef, useState, type PointerEvent } from "react";
import { percent, relative, type Box } from "./geometry";
import { constrain, type Layer } from "./notebook";
import { useImage } from "./session";

function canvas(width: number, height: number) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  return c;
}
function png(c: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(Error("PNG unavailable.")))),
  );
}
export async function renderInk(layer: Layer) {
  const bitmap = await createImageBitmap(layer.mask);
  const c = canvas(bitmap.width, bitmap.height),
    ctx = c.getContext("2d")!;
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  function erase() {
    for (const e of layer.erased)
      ctx.clearRect(e.x * c.width, e.y * c.height, e.width * c.width, e.height * c.height);
  }
  erase();
  if (layer.weight) {
    const pixels = ctx.getImageData(0, 0, c.width, c.height);
    const data = pixels.data;
    const pick = layer.weight > 0 ? Math.max : Math.min;
    for (let pass = 0; pass < Math.abs(layer.weight); pass++) {
      const src = data.slice();
      for (let y = 1; y < c.height - 1; y++)
        for (let x = 1; x < c.width - 1; x++) {
          const i = 4 * (y * c.width + x) + 3;
          data[i] = pick(
            src[i],
            src[i - 4],
            src[i + 4],
            src[i - c.width * 4],
            src[i + c.width * 4],
          );
        }
    }
    ctx.putImageData(pixels, 0, 0);
    erase();
  }
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = layer.color;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}
export async function downloadPage(page: Box, layers: Layer[], background?: HTMLCanvasElement) {
  const scale = Math.min(2, 4096 / Math.max(page.width, page.height));
  const c = canvas(Math.round(page.width * scale), Math.round(page.height * scale));
  const ctx = c.getContext("2d")!;
  ctx.scale(c.width / page.width, c.height / page.height);
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, page.width, page.height);
  if (background) ctx.drawImage(background, 0, 0, page.width, page.height);
  for (const layer of layers) {
    const { x, y, width, height } = layer.box;
    ctx.drawImage(await renderInk(layer), x, y, width, height);
  }
  download(await png(c), "PaperPilot-page.png");
}

export async function inkPng(layer: Layer) {
  return png(await renderInk(layer));
}

export function download(blob: Blob, filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

export function Ink({ layer, page, thumb = false }: { layer: Layer; page: Box; thumb?: boolean }) {
  const [styled, setStyled] = useState<Blob | null>(null);
  const plain = !layer.weight && !layer.erased.length && layer.color === "#142c68";
  useEffect(() => {
    let active = true;
    if (!plain)
      void renderInk(layer)
        .then(png)
        .then((blob) => {
          if (active) setStyled(blob);
        });
    return () => {
      active = false;
    };
  }, [plain, layer.mask, layer.color, layer.weight, layer.erased]);
  const url = useImage(plain ? layer.mask : styled);
  return url ? (
    <img
      draggable={false}
      className={thumb ? "miniInk" : "ink"}
      src={url}
      alt={thumb ? "" : "Captured ink"}
      style={percent(layer.box, page)}
    />
  ) : null;
}

type Change = (label: string, next: Layer | null) => void;
export function Handles({
  layer,
  page,
  erase,
  change,
  preview,
}: {
  layer: Layer;
  page: Box;
  erase: boolean;
  change: Change;
  preview: (box: Box | null) => void;
}) {
  const drag = useRef<{ x: number; y: number; resize: boolean; box: Box } | null>(null);
  const [cut, setCut] = useState<Box | null>(null);
  const [draft, setDraft] = useState<Box | null>(null);
  function point(e: PointerEvent<HTMLDivElement>) {
    const [x, y] = relative(
      e.clientX,
      e.clientY,
      e.currentTarget.parentElement!.getBoundingClientRect(),
    );
    return { x: x * page.width, y: y * page.height };
  }
  function reset() {
    drag.current = null;
    setCut(null);
    setDraft(null);
    preview(null);
  }
  function move(e: PointerEvent<HTMLDivElement>, end = false) {
    const start = drag.current;
    if (!start) return;
    const p = point(e),
      b = start.box,
      dx = p.x - start.x,
      dy = p.y - start.y;
    if (erase) {
      const x = Math.max(b.x, Math.min(start.x, p.x)),
        y = Math.max(b.y, Math.min(start.y, p.y));
      const region = {
        x: (x - b.x) / b.width,
        y: (y - b.y) / b.height,
        width: (Math.min(b.x + b.width, Math.max(start.x, p.x)) - x) / b.width,
        height: (Math.min(b.y + b.height, Math.max(start.y, p.y)) - y) / b.height,
      };
      setCut(region);
      if (end && region.width > 0 && region.height > 0)
        change("erase", { ...layer, erased: [...layer.erased, region] });
    } else {
      const box = constrain(
        start.resize ? { ...b, width: b.width + dx } : { ...b, x: b.x + dx, y: b.y + dy },
        page,
        b.width / b.height,
      );
      setDraft(box);
      preview(box);
      if (end && (dx || dy)) change(start.resize ? "resize" : "move", { ...layer, box });
    }
    if (end) reset();
  }
  return (
    <div
      className={"handles" + (erase ? " cutting" : "")}
      style={percent(draft || layer.box, page)}
      onPointerDown={(e) => {
        if (drag.current) return;
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { ...point(e), resize: e.target !== e.currentTarget, box: layer.box };
      }}
      onPointerMove={(e) => move(e)}
      onPointerUp={(e) => move(e, true)}
      onPointerCancel={reset}
    >
      {!erase && <i title="Drag to resize" />}
      {cut && <span style={percent(cut, { x: 0, y: 0, width: 1, height: 1 })} />}
    </div>
  );
}

export function Inspector({
  layer,
  page,
  erase,
  toggle,
  change,
}: {
  layer: Layer;
  page: Box;
  erase: boolean;
  toggle: () => void;
  change: Change;
}) {
  const b = layer.box;
  return (
    <div className="inspector">
      {layer.incomplete && <p>Interrupted capture. Check this answer for missing ink.</p>}
      <label>
        Ink color
        <input
          type="color"
          value={layer.color}
          onChange={(e) => change("color", { ...layer, color: e.target.value })}
        />
      </label>
      <label>
        Line weight
        <select
          value={layer.weight}
          onChange={(e) => change("weight", { ...layer, weight: Number(e.target.value) })}
        >
          {["Thinner", "Original", "Bold", "Extra bold"].map((s, i) => (
            <option key={s} value={i - 1}>
              {s}
            </option>
          ))}
        </select>
      </label>
      <small>Drag the outline to move. Drag its corner to resize.</small>
      <details>
        <summary>Position and size</summary>
        <form
          key={JSON.stringify(b)}
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            change("placement", {
              ...layer,
              box: constrain(
                {
                  ...b,
                  x: Number(data.get("x")),
                  y: Number(data.get("y")),
                  width: Number(data.get("width")),
                },
                page,
                b.width / b.height,
              ),
            });
          }}
        >
          {(["x", "y", "width"] as const).map((k) => (
            <label key={k}>
              Ink {k}
              <input
                required
                name={k}
                type="number"
                min={k === "width" ? 4 : 0}
                step="any"
                defaultValue={b[k]}
              />
            </label>
          ))}
          <button>Apply position</button>
        </form>
      </details>
      <button aria-pressed={erase} onClick={toggle}>
        {erase ? "Done erasing" : "Erase region"}
      </button>
      {erase && (
        <>
          <small>
            Drag across this answer or enter a rectangle as percentages of its width and height.
          </small>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              const n = (k: string) => Number(data.get(k)) / 100;
              const x = n("left"),
                y = n("top");
              change("erase", {
                ...layer,
                erased: [
                  ...layer.erased,
                  {
                    x,
                    y,
                    width: Math.min(1 - x, n("width")),
                    height: Math.min(1 - y, n("height")),
                  },
                ],
              });
            }}
          >
            {["left", "top", "width", "height"].map((k, i) => (
              <label key={k}>
                Erase {k} %
                <input
                  name={k}
                  required
                  type="number"
                  step="any"
                  min={i < 2 ? 0 : 0.01}
                  max={i < 2 ? 99.99 : 100}
                  defaultValue={i < 2 ? 0 : 10}
                />
              </label>
            ))}
            <button>Apply erase</button>
          </form>
        </>
      )}
      <button className="danger" onClick={() => change("delete", null)}>
        Delete answer
      </button>
    </div>
  );
}
