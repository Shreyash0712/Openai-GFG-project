import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { PDFDocument, PDFDict, PDFName } from "pdf-lib";
import { linkSentinel, rotations, worksheetFixture, worksheetName, worksheetTitle } from "./worksheet-fixture";

const sha256 = (bytes: Uint8Array | Uint8ClampedArray) => createHash("sha256").update(bytes).digest("hex");
type Raster = { width: number; height: number; pixels: Uint8ClampedArray; text: string };

async function inspect(bytes: Uint8Array) {
  const legacy = "pdfjs-dist/legacy/build/pdf.mjs";
  const { getDocument }: typeof import("pdfjs-dist") = await import(legacy);
  const task = getDocument({
    data: new Uint8Array(bytes), useSystemFonts: true, useWasm: false,
  });
  try {
    const document = await task.promise;
    const factory = document.canvasFactory as {
      create(width: number, height: number): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D };
    };
    const images: Raster[] = [];
    for (let i = 1; i <= document.numPages; i++) {
      const page = await document.getPage(i);
      const viewport = page.getViewport({ scale: 2 });
      const { canvas, context } = factory.create(viewport.width, viewport.height);
      await page.render({ canvas, canvasContext: context, viewport }).promise;
      const text = (await page.getTextContent()).items.flatMap((item) => "str" in item ? [item.str] : []).join(" ");
      images.push({
        width: canvas.width,
        height: canvas.height,
        pixels: context.getImageData(0, 0, canvas.width, canvas.height).data,
        text,
      });
    }
    return images;
  } finally {
    await task.destroy();
  }
}

function blueBounds(raster: Raster) {
  let left = raster.width, top = raster.height, right = 0, bottom = 0;
  for (let y = 0; y < raster.height; y++) {
    for (let x = 0; x < raster.width; x++) {
      if (isBlue(raster, x, y)) {
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x + 1);
        bottom = Math.max(bottom, y + 1);
      }
    }
  }
  return [left, top, right, bottom].map((n) => n / 2);
}
function isBlue(raster: Raster, x: number, y: number) {
  const offset = 4 * (y * raster.width + x);
  const pixels = raster.pixels;
  return pixels[offset] < 60 && pixels[offset + 1] < 100 && pixels[offset + 2] > 100;
}

async function openPdf(page: Page, name: string, buffer: Buffer) {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Open PDF" }).click();
  await (await chooser).setFiles({ name, buffer, mimeType: "application/pdf" });
}

async function seedLayers(page: Page, legacy: boolean) {
  await page.evaluate(async (legacy) => {
    const canvas = document.createElement("canvas");
    canvas.width = 120;
    canvas.height = 80;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#142c68";
    ctx.fillRect(24, 16, 36, 24);
    ctx.fillRect(72, 52, 12, 8);
    const mask = await new Promise<Blob>((resolve) => canvas.toBlob((blob) => resolve(blob!)));
    const db = await new Promise<IDBDatabase>((resolve) => {
      const open = indexedDB.open("paperpilot", 1);
      open.onsuccess = () => resolve(open.result);
    });
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction("books", "readwrite");
      const books = transaction.objectStore("books");
      const current = books.get(localStorage.getItem("paperpilot.last")!);
      current.onsuccess = () => {
        const book = current.result;
        book.pages = book.pages.map((p: { layers: unknown[] }, i: number) => {
          if (i < 4) p.layers = [{
            id: `fixture-answer-${i}`, box: { x: 40, y: 50, width: 120, height: 80 },
            mask, color: "#142c68", weight: 0, erased: [], incomplete: false, rev: 1,
          }];
          return p;
        });
        if (legacy) {
          book.pages = [book.pages[0]];
          book.past = [{ pages: [{ ...book.pages[0], layers: [] }], page: 0, label: "capture" }];
        }
        books.put(book);
      };
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
    db.close();
  }, legacy);
}

test("PDF pages, private rendering, placement, exports and presentation", async ({ page, context, baseURL }, info) => {
  test.setTimeout(120000);
  const original = await worksheetFixture();
  const inputPath = info.outputPath("source.pdf");
  await writeFile(inputPath, original);
  const digest = sha256(original);
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(request.method() + " " + request.url() + " " + (request.postData() || ""));
  });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await openPdf(page, worksheetName, original);
  await expect(page.locator(".textLayer")).toContainText("Selectable answer landmark 0");
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await seedLayers(page, false);
  await page.reload();
  const nav = page.getByRole("navigation", { name: "PDF pages" });
  await expect(page.locator(".ink")).toHaveCount(1);
  await nav.getByRole("button", { name: "Next PDF page" }).click();
  const rotatedText = page.locator(".textLayer span").filter({ hasText: "Selectable answer landmark 90" });
  await expect(rotatedText).toBeVisible();
  const textBounds = (await rotatedText.boundingBox())!;
  expect(textBounds.height).toBeGreaterThan(textBounds.width * 3);
  await page.mouse.move(textBounds.x + textBounds.width / 2, textBounds.y + 3);
  await page.mouse.down();
  await page.mouse.move(textBounds.x + textBounds.width / 2, textBounds.y + textBounds.height - 3);
  await page.mouse.up();
  expect(await page.evaluate(() => window.getSelection()?.toString())).toContain("answer landmark");
  await page.evaluate(() => window.getSelection()?.removeAllRanges());
  const paper = () => page.locator(".page").boundingBox();
  const ink = () => page.locator(".ink").boundingBox();
  const measure = async () => {
    const a = (await paper())!, b = (await ink())!;
    return [b.x - a.x, b.y - a.y, b.width, b.height];
  };
  await page.getByRole("button", { name: "Zoom in" }).click();
  await page.getByRole("button", { name: "Zoom in" }).click();
  const placed = await measure();
  for (let i = 0; i < 20; i++) {
    await page.getByRole("button", { name: "Zoom in" }).click();
    await page.getByLabel("Page view").evaluate((element) => element.scrollTo(80, 80));
    await page.getByRole("button", { name: "Zoom out" }).click();
  }
  expect(await measure()).toEqual(placed);
  await page.getByRole("button", { name: "Fit", exact: true }).click();
  await page.getByRole("button", { name: "Edit answer 1" }).click();
  await page.getByRole("button", { name: "Erase region", exact: true }).click();
  await page.getByLabel("Erase width %").fill("100");
  await page.getByLabel("Erase height %").fill("100");
  await page.getByRole("button", { name: "Apply erase" }).click();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await page.screenshot({ path: info.outputPath("pdf-editor.png") });
  await page.getByRole("button", { name: "Present", exact: true }).click();
  await expect(page.getByRole("button", { name: "Exit presentation" })).toBeFocused();
  await expect(page.getByRole("complementary", { name: "Setup" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Edit answer 1" })).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("presentation.png") });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Present", exact: true })).toBeFocused();

  // Reopen from IndexedDB and navigate while the fully loaded app is offline.
  const existingBook = await page.getByLabel("Open on this device").inputValue();
  await context.setOffline(true);
  await page.getByRole("button", { name: "New whiteboard" }).click();
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await page.getByLabel("Open on this device").selectOption(existingBook);
  await expect(page.locator(".textLayer")).toContainText("Selectable answer landmark 90");
  await nav.getByRole("spinbutton", { name: "PDF page" }).fill("5");
  await nav.getByRole("button", { name: "Go", exact: true }).click();
  await expect(page.locator(".page canvas")).toBeVisible();
  await expect(page.locator(".ink")).toHaveCount(0);
  await nav.getByRole("button", { name: "Previous PDF page" }).click();
  await expect(page.locator(".textLayer")).toContainText("Selectable answer landmark 270");
  await expect(page.locator(".ink")).toHaveCount(1);
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await page.evaluate(() => {
    const original = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (callback) {
      HTMLCanvasElement.prototype.toBlob = original;
      callback(null);
    };
  });
  await page.getByRole("button", { name: "Export annotated PDF" }).click();
  await expect(page.getByRole("alert")).toContainText("PDF export failed");
  const pngPending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save PNG" }).click();
  const png = await pngPending;
  const pngBytes = await readFile((await png.path())!);
  expect(png.suggestedFilename()).toBe("PaperPilot-page.png");
  expect(pngBytes.subarray(1, 4).toString()).toBe("PNG");
  const exporting = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export annotated PDF" }).click();
  const file = await exporting;
  expect(file.suggestedFilename()).toBe("Private worksheet sentinel-annotated.pdf");
  const exportedPath = info.outputPath("annotated.pdf");
  await file.saveAs(exportedPath);
  await context.setOffline(false);

  const exported = await readFile(exportedPath);
  const sourceImages = await inspect(original);
  const outputImages = await inspect(exported);
  expect(outputImages.map((image) => image.text)).toEqual(sourceImages.map((image) => image.text));
  expect(sha256(outputImages[4].pixels)).toBe(sha256(sourceImages[4].pixels));
  expect(sha256(await readFile(inputPath))).toBe(digest);
  const storedHash = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const open = indexedDB.open("paperpilot", 1);
      open.onsuccess = () => resolve(open.result);
    });
    const file = await new Promise<File>((resolve) => {
      const req = db.transaction("books").objectStore("books").get(localStorage.getItem("paperpilot.last")!);
      req.onsuccess = () => resolve(req.result.pdf);
    });
    db.close();
    return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", await file.arrayBuffer())));
  });
  expect(Buffer.from(storedHash).toString("hex")).toBe(digest);
  for (const [index, rotation] of rotations.entries()) {
    const residuals = blueBounds(outputImages[index]).map((value, i) => Math.abs(value - [64, 66, 124, 110][i]));
    // UserUnit=2 on the last rotated page, so these are conservative point tolerances.
    expect(Math.max(...residuals), `rotation ${rotation}`).toBeLessThanOrEqual(1);
    expect(isBlue(outputImages[index], 82 * 2, 78 * 2)).toBe(true);
    expect(isBlue(outputImages[index], 118 * 2, 106 * 2)).toBe(true);
    expect(isBlue(outputImages[index], 118 * 2, 78 * 2)).toBe(false);
  }
  const parsed = await PDFDocument.load(exported, { updateMetadata: false });
  expect(parsed.catalog.has(PDFName.of("OpenAction"))).toBe(false);
  expect((parsed.catalog.lookup(PDFName.of("Names")) as PDFDict).has(PDFName.of("JavaScript"))).toBe(false);
  expect(requests).toEqual(requests.filter((request) =>
    request.startsWith("GET blob:") ||
      (request.startsWith(`GET ${baseURL}/`) && /^(?:assets\/[\w.-]+)? $/.test(request.slice(`GET ${baseURL}/`.length))),
  ));
  expect(requests.join("\n")).not.toContain(linkSentinel);
  expect(requests.join("\n")).not.toContain(worksheetTitle);
  expect(requests.join("\n")).not.toContain(worksheetName);
  expect(errors).toEqual([]);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(nav.getByRole("spinbutton", { name: "PDF page" })).toBeVisible();
  const setup = page.getByRole("complementary", { name: "Setup" });
  await expect(setup).toBeHidden();
  await page.getByRole("button", { name: "Show setup" }).click();
  await expect(setup).toBeVisible();
  await page.getByRole("button", { name: "Hide setup" }).click();
  await expect(setup).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const violations = (await new AxeBuilder({ page }).analyze()).violations;
  expect(violations.filter((v) => v.impact === "critical" || v.impact === "serious")).toEqual([]);
  await page.screenshot({ path: info.outputPath("pdf-narrow.png"), fullPage: true });
});

test("invalid imports preserve the notebook and legacy PDF history expands", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Saved on this device")).toBeVisible();
  const label = page.getByLabel("Open on this device");
  const initial = await label.inputValue();
  await openPdf(page, "invalid.pdf", Buffer.from("plain text"));
  await expect(page.getByRole("alert")).toContainText("valid PDF");
  const form = await PDFDocument.create();
  form.getForm().createTextField("Interactive").addToPage(form.addPage());
  await openPdf(page, "form.pdf", Buffer.from(await form.save()));
  await expect(page.getByRole("alert")).toContainText("Interactive forms and signed PDFs");
  const odd = await PDFDocument.create();
  odd.addPage();
  odd.addPage([12, 900]);
  await openPdf(page, "tiny-second-page.pdf", Buffer.from(await odd.save()));
  await expect(page.getByRole("alert")).toContainText("Page 2 has unsupported dimensions");
  await expect(label).toHaveValue(initial);

  await openPdf(page, worksheetName, await worksheetFixture());
  await expect(page.locator(".textLayer")).toContainText("Selectable answer landmark 0");
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await seedLayers(page, true);
  await page.reload();
  await expect(page.locator(".ink")).toHaveCount(1);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator(".ink")).toHaveCount(0);
  await page.getByRole("button", { name: "Next PDF page" }).click();
  await expect(page.locator(".textLayer")).toContainText("Selectable answer landmark 90");
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(page.locator(".ink")).toHaveCount(1);
});
