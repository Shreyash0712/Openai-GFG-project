import type { Box } from "./geometry";

export const board = { x: 0, y: 0, width: 900, height: 1200 };
export type Layer = {
  id: string;
  box: Box;
  mask: Blob;
  color: string;
  weight: number;
  erased: Box[];
  incomplete: boolean;
  rev: number;
};
export type Sheet = { id: string; layers: Layer[] };
type Snapshot = { pages: Sheet[]; page: number; label: string };
export type Binding = {
  group: string;
  calibration: string;
  baseline: string | null;
  pageId: string;
  patch: number[];
  box: Box;
  rev: number;
  mask: Blob | null;
};
export type Book = {
  id: string;
  title: string;
  pdf: File | null;
  version: number;
  pages: Sheet[];
  page: number;
  past: Snapshot[];
  future: Snapshot[];
  active: Binding | null;
  zoom: number | null;
  scroll: [number, number];
};
export const emptyPage = (): Sheet => ({ id: crypto.randomUUID(), layers: [] });
export function newBook(pdf: File | null = null, pageCount = 1): Book {
  const book: Book = {
    id: crypto.randomUUID(),
    title: pdf?.name || "Whiteboard",
    pdf,
    version: 0,
    pages: [emptyPage()],
    page: 0,
    past: [],
    future: [],
    active: null,
    zoom: null,
    scroll: [0, 0],
  };
  return withWorksheetPages(book, pageCount);
}

// Legacy notebooks have just the first PDF page. Preserve its ID and expand
// every history snapshot so undo cannot remove or reassign fixed PDF pages.
export function withWorksheetPages(book: Book, count: number): Book {
  if (!book.pdf || book.pages.length === count) return book;
  const pages = Array.from({ length: count }, (_, index) =>
    book.pages[index] ?? { id: `${book.id}:pdf:${index + 1}`, layers: [] },
  );
  const expand = (snapshot: Snapshot) => ({
    ...snapshot,
    pages: pages.map((page, index) => snapshot.pages[index] ?? { id: page.id, layers: [] }),
  });
  return { ...book, pages, past: book.past.map(expand), future: book.future.map(expand) };
}
const snapshot = (b: Book, label: string): Snapshot => ({ pages: b.pages, page: b.page, label });
export function commit(b: Book, label: string, pages: Sheet[], page = b.page): Book {
  if (b.active) return b;
  return { ...b, pages, page, past: [...b.past, snapshot(b, label)].slice(-40), future: [] };
}
export function travel(b: Book, undo: boolean): Book {
  const from = undo ? "past" : "future",
    to = undo ? "future" : "past";
  const next = b[from].at(-1);
  if (!next || b.active) return b;
  return {
    ...b,
    pages: next.pages,
    page: next.page,
    [from]: b[from].slice(0, -1),
    [to]: [...b[to], snapshot(b, next.label)],
    scroll: [0, 0],
  };
}
export function editLayers(b: Book, label: string, layers: Layer[]) {
  return commit(
    b,
    label,
    b.pages.map((p, i) => (i === b.page ? { ...p, layers } : p)),
  );
}
export function liveLayer(a: Binding, incomplete = false): Layer | null {
  return (
    a.mask && {
      id: a.group,
      box: a.box,
      mask: a.mask,
      rev: a.rev,
      color: "#142c68",
      weight: 0,
      erased: [],
      incomplete,
    }
  );
}
export function finish(b: Book, interrupted: boolean): Book {
  const a = b.active;
  if (!a) return b;
  const layer = liveLayer(a, interrupted);
  const page = b.pages.findIndex((p) => p.id === a.pageId);
  if (page < 0) throw Error("The original page is missing. Keep this tab open.");
  const closed = { ...b, active: null, page };
  return layer ? editLayers(closed, "capture", [...b.pages[page].layers, layer]) : closed;
}
export function receive(
  b: Book,
  msg: Pick<Binding, "group" | "calibration" | "baseline" | "rev">,
  mask: Blob,
): Book {
  const a = b.active;
  if (
    !a ||
    msg.group !== a.group ||
    msg.calibration !== a.calibration ||
    !msg.baseline ||
    (a.baseline && msg.baseline !== a.baseline) ||
    !Number.isSafeInteger(msg.rev) ||
    msg.rev <= a.rev
  )
    return b;
  return { ...b, active: { ...a, baseline: msg.baseline, rev: msg.rev, mask } };
}
export function constrain(box: Box, page: Box, aspect: number): Box {
  const width = Math.min(page.width, page.height * aspect, Math.max(4, box.width));
  const height = width / aspect;
  return {
    width,
    height,
    x: Math.max(0, Math.min(page.width - width, box.x)),
    y: Math.max(0, Math.min(page.height - height, box.y)),
  };
}
