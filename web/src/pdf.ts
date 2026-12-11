import { AnnotationMode, getDocument, GlobalWorkerOptions, PDFWorker, TextLayer } from "pdfjs-dist";
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import type { Box } from "./geometry";

export { worksheetCopy, boardCopy } from "./pdfExport";

GlobalWorkerOptions.workerSrc = worker;
let worksheetWorker: PDFWorker | undefined;

const assets = import.meta.glob<string>(
  ["../../node_modules/pdfjs-dist/cmaps/*.bcmap", "../../node_modules/pdfjs-dist/standard_fonts/*.{pfb,ttf}"],
  { eager: true, query: "?url&inline", import: "default" },
);
const assetUrls = new Map(Object.entries(assets).map(([path, url]) => [path.split("/").at(-1), url]));

class LocalPdfAssets {
  async fetch({ filename }: { filename: string }) {
    const url = assetUrls.get(filename);
    if (!url) throw Error("Unsupported PDF font resource.");
    return Uint8Array.from(atob(url.slice(url.indexOf(",") + 1)), (char) => char.charCodeAt(0));
  }
}
type View = ReturnType<PDFPageProxy["getViewport"]>;
type WorksheetPage = {
  bounds: Box;
  viewport: View;
};

export type Worksheet = {
  pdf: PDFDocumentProxy;
  pages: WorksheetPage[];
};

export type WorksheetView = {
  canvas: HTMLCanvasElement;
  text: HTMLDivElement;
};

export async function openWorksheet(file: File, signal: AbortSignal): Promise<Worksheet> {
  if (!file.size || file.size > 25 * 1024 * 1024) throw Error("Choose a PDF up to 25 MiB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!/%PDF-\d\.\d/.test(new TextDecoder().decode(bytes.subarray(0, 1024))))
    throw Error("Choose a valid PDF file.");
  signal.throwIfAborted();
  const task = getDocument({
    data: bytes,
    worker: (worksheetWorker ??= new PDFWorker()),
    stopAtErrors: true,
    useSystemFonts: true,
    useWasm: false,
    useWorkerFetch: false,
    BinaryDataFactory: LocalPdfAssets,
    canvasMaxAreaInBytes: 48_000_000,
    maxImageSize: 16_000_000,
    enableXfa: false,
  });
  const close = () => void task.destroy().catch(() => {});
  signal.addEventListener("abort", close, { once: true });
  try {
    const pdf = await task.promise;
    if (!pdf.numPages || pdf.numPages > 100) throw Error("Choose a PDF with 1 to 100 pages.");
    if (await pdf.getPermissions()) throw Error("Encrypted and password-protected PDFs are unsupported.");
    const { info } = await pdf.getMetadata();
    const metadata = info as Record<string, unknown>;
    if (
      metadata.IsAcroFormPresent ||
      metadata.IsXFAPresent ||
      metadata.IsSignaturesPresent ||
      pdf.isPureXfa
    )
      throw Error("Interactive forms and signed PDFs are unsupported.");
    const pages: WorksheetPage[] = [];
    for (let number = 1; number <= pdf.numPages; number++) {
      signal.throwIfAborted();
      const proxy = await pdf.getPage(number);
      const viewport = proxy.getViewport({ scale: 1 });
      const { width, height } = viewport;
      if (
        !Number.isFinite(width + height) ||
        Math.min(width, height) < 16 ||
        Math.max(width, height) > 4000
      )
        throw Error(`Page ${number} has unsupported dimensions.`);
      pages.push({ viewport, bounds: { x: 0, y: 0, width, height } });
    }
    return { pdf, pages };
  } catch (e) {
    signal.removeEventListener("abort", close);
    await task.destroy().catch(() => {});
    if (signal.aborted) throw signal.reason;
    if (e instanceof Error && e.name === "PasswordException")
      throw Error("Encrypted and password-protected PDFs are unsupported.");
    if (e instanceof Error && e.name === "InvalidPDFException")
      throw Error("This PDF could not be read. Choose a valid PDF.");
    throw e;
  }
}

export async function renderWorksheetPage(
  sheet: Worksheet,
  index: number,
  signal: AbortSignal,
): Promise<WorksheetView> {
  const proxy = await sheet.pdf.getPage(index + 1);
  signal.throwIfAborted();
  const { width, height } = sheet.pages[index].bounds;
  const scale = Math.min(
    Math.max(2, devicePixelRatio),
    4096 / Math.max(width, height),
    Math.sqrt(12_000_000 / (width * height)),
    3,
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  canvas.setAttribute("aria-hidden", "true");
  const task = proxy.render({
    canvas,
    viewport: sheet.pages[index].viewport,
    transform: [canvas.width / width, 0, 0, canvas.height / height, 0, 0],
    annotationMode: AnnotationMode.ENABLE,
  });
  const text = document.createElement("div");
  text.className = "textLayer";
  const viewport = sheet.pages[index].viewport;
  text.style.setProperty("--total-scale-factor", String(viewport.userUnit));
  const layer = new TextLayer({
    container: text,
    viewport,
    textContentSource: proxy.streamTextContent(),
  });
  // PDF.js lays out text before applying the page's quarter-turn.
  const sideways = viewport.rotation % 180 !== 0;
  text.style.width = `${sideways ? height : width}px`;
  text.style.height = `${sideways ? width : height}px`;
  const cancel = () => {
    task.cancel();
    layer.cancel();
  };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    await Promise.all([task.promise, layer.render()]);
    signal.throwIfAborted();
    return { canvas, text };
  } catch (error) {
    cancel();
    throw error;
  } finally {
    signal.removeEventListener("abort", cancel);
    proxy.cleanup();
  }
}
