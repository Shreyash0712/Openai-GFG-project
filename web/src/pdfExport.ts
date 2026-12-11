import { degrees, PDFArray, PDFDict, PDFDocument, PDFName, type PDFPage } from "pdf-lib";
import { download, inkPng } from "./ink";
import { board, liveLayer, type Book, type Layer } from "./notebook";
import type { Box } from "./geometry";
import type { Worksheet } from "./pdf";

type View = Worksheet["pages"][number]["viewport"];

// The PNG's X axis points right on the displayed page, and its Y axis up.
export function pdfPlacement(view: Pick<View, "convertToPdfPoint">, box: Box) {
  const [x, y] = view.convertToPdfPoint(box.x, box.y + box.height);
  const [rightX, rightY] = view.convertToPdfPoint(box.x + box.width, box.y + box.height);
  const [topX, topY] = view.convertToPdfPoint(box.x, box.y);
  return {
    x,
    y,
    width: Math.hypot(rightX - x, rightY - y),
    height: Math.hypot(topX - x, topY - y),
    angle: Math.atan2(rightY - y, rightX - x) * (180 / Math.PI),
  };
}

const activeActions = new Set([
  "JavaScript", "Launch", "URI", "GoToR", "GoToE", "SubmitForm", "ResetForm",
  "ImportData", "Rendition", "Movie", "Sound", "Named", "RichMediaExecute",
]);
const activeAnnotations = new Set(["FileAttachment", "Sound", "Movie", "Screen", "RichMedia", "3D"]);
const key = PDFName.of;

function stripDocumentActions(doc: PDFDocument) {
  for (const name of ["OpenAction", "AA", "AF"]) doc.catalog.delete(key(name));
  const names = doc.catalog.lookup(key("Names"));
  if (names instanceof PDFDict)
    for (const name of ["JavaScript", "EmbeddedFiles"]) names.delete(key(name));
  for (const page of doc.getPages()) {
    page.node.delete(key("AA"));
    page.node.delete(key("AF"));
    const annotations = page.node.lookup(key("Annots"));
    if (!(annotations instanceof PDFArray)) continue;
    for (let i = annotations.size() - 1; i >= 0; i--) {
      const annotation = annotations.lookup(i);
      if (!(annotation instanceof PDFDict)) continue;
      const subtype = annotation.lookup(key("Subtype"));
      if (subtype instanceof PDFName && activeAnnotations.has(subtype.decodeText())) {
        annotations.remove(i);
      } else {
        annotation.delete(key("AA"));
        annotation.delete(key("AF"));
      }
    }
  }
  for (const [, value] of doc.context.enumerateIndirectObjects()) {
    if (value instanceof PDFDict) clearAction(value);
  }
  function clearAction(entry: PDFDict | PDFArray, visited = new WeakSet<object>()) {
    if (visited.has(entry)) return;
    visited.add(entry);
    if (entry instanceof PDFDict) {
      const action = entry.get(key("S"));
      if (action instanceof PDFName && activeActions.has(action.decodeText())) {
        for (const [name] of entry.entries()) entry.delete(name);
        return;
      }
    }
    const values = entry instanceof PDFDict ? entry.values() : entry.asArray();
    for (const value of values)
      if (value instanceof PDFDict || value instanceof PDFArray) clearAction(value, visited);
  }
}

async function paint(
  doc: PDFDocument,
  page: PDFPage,
  layers: Layer[],
  placement: (box: Box) => Box & { angle: number },
) {
  for (const layer of layers) {
    const bytes = await (await inkPng(layer)).arrayBuffer();
    const image = await doc.embedPng(bytes);
    const { angle, ...box } = placement(layer.box);
    page.drawImage(image, { ...box, rotate: degrees(angle) });
  }
}

function exportLayers(book: Book, index: number) {
  const page = book.pages[index];
  const live = book.active?.pageId === page.id && liveLayer(book.active);
  return live ? [...page.layers, live] : page.layers;
}

export async function worksheetCopy(book: Book, worksheet: Worksheet) {
  if (!book.pdf) throw Error("Open a worksheet before exporting.");
  const doc = await PDFDocument.load(await book.pdf.arrayBuffer(), { updateMetadata: false });
  if (doc.getPageCount() !== worksheet.pages.length) throw Error("The PDF page count changed.");
  stripDocumentActions(doc);
  for (const [index, page] of doc.getPages().entries()) {
    await paint(doc, page, exportLayers(book, index), (box) =>
      pdfPlacement(worksheet.pages[index].viewport, box),
    );
  }
  const bytes = await doc.save();
  download(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }),
    book.pdf.name.replace(/\.pdf$/i, "") + "-annotated.pdf");
}

export async function boardCopy(book: Book) {
  const doc = await PDFDocument.create();
  for (const index of book.pages.keys()) {
    const page = doc.addPage([board.width, board.height]);
    await paint(doc, page, exportLayers(book, index), (box) => ({
      ...box, y: board.height - box.y - box.height, angle: 0,
    }));
  }
  const bytes = await doc.save();
  download(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }), "PaperPilot-board.pdf");
}
