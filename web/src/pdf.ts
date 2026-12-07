import { getDocument, GlobalWorkerOptions, AnnotationMode } from "pdfjs-dist";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = worker;
export async function openWorksheet(file: File) {
  if (!file.size || file.size > 25 * 1024 * 1024) throw Error("Choose a PDF up to 25 MiB.");
  const task = getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    stopAtErrors: true,
    useSystemFonts: true,
    useWasm: false,
    maxImageSize: 16000000,
    enableXfa: false,
  });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > 100) throw Error("Choose a worksheet with at most 100 pages.");
    const page = await pdf.getPage(1);
    const view = page.getViewport({ scale: 1 });
    const { width, height } = view;
    if (
      page.rotate ||
      !Number.isFinite(width + height) ||
      Math.min(width, height) < 16 ||
      Math.max(width, height) > 4000
    )
      throw Error("Choose a standard upright first page.");
    const scale = Math.min(
      3,
      4096 / Math.max(width, height),
      Math.sqrt(12000000 / (width * height)),
    );
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    await page.render({ canvas, viewport, annotationMode: AnnotationMode.DISABLE }).promise;
    return { canvas, bounds: { x: 0, y: 0, width, height }, name: file.name, count: pdf.numPages };
  } finally {
    await task.destroy();
  }
}
