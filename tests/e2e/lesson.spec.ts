import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";
import { degrees, PDFDocument } from "pdf-lib";

async function accessible(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations
      .filter((v) => ["critical", "serious"].includes(v.impact || ""))
      .map((v) => v.id),
  ).toEqual([]);
}
test("two clients send a decimal to the board and a private PDF box over TLS", async ({
  page,
  browser,
  baseURL,
}, info) => {
  test.setTimeout(120000);
  const laptop = page;
  await laptop.addInitScript(() => {
    const NativeSocket = window.WebSocket;
    window.WebSocket = class extends NativeSocket {
      constructor(url: string | URL, protocols?: string | string[]) {
        super(url, protocols);
        Object.assign(window, { dropConnection: () => this.close(4000, "Test interruption") });
      }
    };
    let copied = "";
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (value: string) => {
          copied = value;
        },
        readText: async () => copied,
      },
    });
  });
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    ignoreHTTPSErrors: true,
  });
  const phone = await mobile.newPage();
  console.log("Chrome", browser.version());
  const timings: number[] = [];
  let uploads = 0;
  phone.on("websocket", (ws) =>
    ws.on("framesent", ({ payload }) => {
      if (typeof payload !== "string") uploads++;
    }),
  );
  phone.on("websocket", (ws) =>
    ws.on("framereceived", ({ payload }) => {
      if (typeof payload !== "string") return;
      const msg = JSON.parse(payload);
      if (typeof msg.processingMs === "number") timings.push(msg.processingMs);
    }),
  );
  const traffic: string[] = [],
    errors: string[] = [];
  laptop.on("pageerror", (e) => errors.push(e.message));
  phone.on("pageerror", (e) => errors.push(e.message));
  laptop.on("request", (r) =>
    traffic.push(r.method() + " " + r.url() + " " + (r.postData() || "")),
  );
  laptop.on("websocket", (ws) =>
    ws.on("framesent", ({ payload }) =>
      traffic.push("WS " + (typeof payload === "string" ? payload : "binary")),
    ),
  );
  await phone.addInitScript(() => {
    const paper = document.createElement("canvas");
    paper.width = 800;
    paper.height = 600;
    const ctx = paper.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 800, 600);
    ctx.fillStyle = "black";
    ctx.font = "22px Georgia";
    ctx.fillText("Top ↑", 370, 155);
    for (const [x, y] of [
      [80, 60],
      [720, 60],
      [720, 540],
      [80, 540],
    ]) {
      ctx.beginPath();
      ctx.arc(x, y, 10, 0, Math.PI * 2);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    Object.assign(window, {
      drawControls: () => {
        ctx.fillStyle = "#102761";
        ctx.font = "26px Georgia";
        ctx.fillText("↶   Save   Next", 270, 445);
        ctx.strokeRect(381, 417, 78, 36);
      },
      extraMarks: () => {
        ctx.fillStyle = "black";
        ctx.fillRect(205, 395, 60, 3);
        ctx.fillRect(510, 395, 60, 3);
      },
      coverCorner: (covered: boolean) => {
        ctx.fillStyle = "white";
        ctx.fillRect(60, 520, 40, 40);
        if (!covered) {
          ctx.beginPath();
          ctx.arc(80, 540, 10, 0, Math.PI * 2);
          ctx.stroke();
        }
      },
      write: (start: number) => {
        ctx.fillStyle = "#102761";
        // A known, isolated decimal lets us check actual placement during coverage.
        ctx.beginPath();
        ctx.arc(start + 30, 350, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = "italic 52px Georgia";
        ctx.fillText("0.5  →", start, 300);
      },
    });
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      if (constraints?.audio !== false) throw Error("Audio requested");
      const stream = paper.captureStream(10);
      setInterval(() => {
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, 1, 1);
      }, 100);
      Object.assign(window, { track: stream.getVideoTracks()[0] });
      return stream;
    };
  });
  await laptop.goto("/");
  await accessible(laptop);
  await laptop.screenshot({ path: info.outputPath("studio.png") });
  await laptop.getByText("Pair phone", { exact: true }).click();
  await laptop.getByText("Copy link").click();
  const link = await laptop.evaluate(() => navigator.clipboard.readText());
  await phone.goto(link);
  await expect(phone).toHaveURL(baseURL + "/join");
  await expect(phone.getByText("Allow camera and processing")).toBeEnabled();
  expect(await phone.evaluate(() => "track" in window)).toBe(false);
  await phone.getByText("Allow camera and processing").click();
  await expect(phone.getByText("Freeze view")).toBeVisible();
  await phone.getByText("Freeze view").click();
  const photo = phone.getByAltText("Frozen paper");
  await expect(photo).toBeVisible();
  await expect(phone.locator(".photo b")).toHaveCount(4);
  await phone.screenshot({ path: info.outputPath("corners.png") });
  await phone.getByText("Check alignment").click();
  await expect(phone.getByAltText("Aligned writing area")).toBeVisible();
  await phone.getByText("Adjust corners").click();
  await phone.getByText("Undo tap").click();
  const bounds = (await photo.boundingBox())!;
  await photo.click({ position: { x: 0.1 * bounds.width, y: 0.9 * bounds.height } });
  await phone.getByText("Check alignment").click();
  await expect(phone.getByAltText("Aligned writing area")).toBeVisible();
  await phone.screenshot({ path: info.outputPath("alignment.png") });
  await phone.getByText("Confirm orientation").click();
  await expect(laptop.getByText("Paper aligned")).toBeVisible();
  await accessible(phone);
  const ink = laptop.locator(".ink");
  async function write(x: number) {
    await laptop.getByRole("button", { name: "Start ink" }).click();
    await expect(laptop.getByRole("status")).toHaveText("Ready · Write now");
    await expect(phone.locator(".shade")).toBeVisible();
    await phone.evaluate((x) => {
      (window as any).coverCorner(true);
      (window as any).write(x);
    }, x);
    const revealed = Date.now();
    await expect(laptop.getByRole("status")).toHaveText("Live · Ink detected");
    await expect
      .poll(() =>
        ink
          .evaluate((img: HTMLImageElement, start) => {
            if (!img.naturalWidth) return 0;
            const canvas = document.createElement("canvas");
            canvas.width = img.naturalWidth;
            canvas.height = img.naturalHeight;
            const ctx = canvas.getContext("2d")!;
            ctx.drawImage(img, 0, 0);
            const dx = Math.round(((start + 30 - 80) * 999) / 640 - 60);
            if (!ctx.getImageData(dx, 408, 1, 1).data[3]) return 0;
            return ctx
              .getImageData(0, 0, canvas.width, canvas.height)
              .data.filter((v, i) => i % 4 === 3 && v > 128).length;
          }, x)
          .catch(() => 0),
      )
      .toBeGreaterThan(400);
    console.log("Covered decimal observed within (ms)", Date.now() - revealed);
    await expect(phone.getByText(/Tracking three dots/)).toBeVisible();
    if (x === 180) await phone.screenshot({ path: info.outputPath("live.png") });
    await phone.evaluate(() => (window as any).coverCorner(false));
    if (x === 180) {
      await laptop.getByRole("button", { name: "Pause ink" }).click();
      await expect(phone.getByText("Paused · Uploads stopped")).toBeVisible();
      const stopped = uploads;
      await phone.waitForTimeout(650); // Observe three scheduled capture periods.
      expect(uploads).toBe(stopped);
      await expect(laptop.getByText("Saved on this device")).toBeVisible();
      await laptop.reload();
      await expect(laptop.getByText("Paused · Uploads stopped").first()).toBeVisible();
      await expect(ink).toHaveCount(1);
      await phone.getByRole("button", { name: "Resume ink" }).click();
      await expect(laptop.getByRole("status")).toHaveText("Live · Ink detected");
      await laptop.evaluate(() => (window as any).dropConnection());
      await expect(phone.getByText("Paused · Uploads stopped")).toBeVisible();
      await expect(laptop.getByRole("button", { name: "Resume ink" })).toBeVisible();
      await laptop.getByRole("button", { name: "Resume ink" }).click();
      await expect(laptop.getByRole("status")).toHaveText("Live · Ink detected");
    }
    await laptop.getByText("Finish ink").click();
    await expect(laptop.getByText("Paper aligned")).toBeVisible();
  }
  await write(180);
  await laptop.screenshot({ path: info.outputPath("board.png") });
  await laptop.getByRole("button", { name: "Edit answer 1" }).click();
  await laptop.getByLabel("Ink color").fill("#bb2244");
  await laptop.getByLabel("Line weight").selectOption("1");
  await laptop.getByText("Position and size").click();
  await laptop.getByLabel("Ink width").fill("540");
  await laptop.getByLabel("Ink x", { exact: true }).fill("100");
  await laptop.getByText("Apply position").click();
  await laptop.getByText("Erase region").click();
  await laptop.getByLabel("Erase width %").fill("100");
  await laptop.getByLabel("Erase height %").fill("100");
  await laptop.getByText("Apply erase").click();
  async function pixels() {
    return ink
      .evaluate((img: HTMLImageElement) => {
        if (!img.complete || !img.naturalWidth) return -1;
        const c = document.createElement("canvas");
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const ctx = c.getContext("2d")!;
        ctx.drawImage(img, 0, 0);
        return ctx.getImageData(0, 0, c.width, c.height).data.filter((v, i) => i % 4 === 3 && v > 0)
          .length;
      })
      .catch(() => -1);
  }
  await expect.poll(pixels).toBe(0);
  await laptop.getByRole("button", { name: "Undo", exact: true }).click();
  await expect.poll(pixels).toBeGreaterThan(400);
  await laptop.getByText("Add page").click();
  await expect(ink).toHaveCount(0);
  await laptop.getByText("Start ink", { exact: true }).click();
  await expect(laptop.getByRole("status")).toHaveText("Ready · Write now");
  await phone.evaluate(() => (window as any).drawControls());
  await expect.poll(pixels).toBeGreaterThan(100);
  await expect(laptop.getByRole("button", { name: "Page 2" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(laptop.getByRole("button", { name: "Undo", exact: true })).toBeDisabled();
  await laptop.getByText("Finish ink").click();
  await expect(laptop.getByText("Paper aligned")).toBeVisible();
  await expect(laptop.getByText("Saved on this device")).toBeVisible();
  await laptop.reload();
  await laptop.getByRole("button", { name: "Page 1", exact: true }).click();
  await expect.poll(pixels).toBeGreaterThan(400);
  await laptop.getByRole("button", { name: "Edit answer 1" }).click();
  await expect(laptop.getByLabel("Ink color")).toHaveValue("#bb2244");
  await expect(laptop.getByLabel("Line weight")).toHaveValue("1");
  await laptop.screenshot({ path: info.outputPath("editor.png") });
  await laptop.getByText("Delete answer").click();
  await expect(ink).toHaveCount(0);
  await laptop.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(ink).toHaveCount(1);
  await expect(laptop.getByText("Saved on this device")).toBeVisible();
  const boardDownload = laptop.waitForEvent("download");
  await laptop.getByRole("button", { name: "Export board PDF" }).click();
  const boardFile = await boardDownload;
  expect(boardFile.suggestedFilename()).toBe("PaperPilot-board.pdf");
  const boardPdf = await PDFDocument.load(await readFile((await boardFile.path())!));
  expect(boardPdf.getPages().map((p) => p.getSize())).toEqual([
    { width: 900, height: 1200 }, { width: 900, height: 1200 },
  ]);
  laptop.on("dialog", (dialog) => dialog.accept());
  traffic.length = 0;
  const chooser = laptop.waitForEvent("filechooser");
  await laptop.getByRole("button", { name: "Open PDF" }).click();
  const sample = await PDFDocument.load(await readFile("assets/sample/decimals.pdf"));
  sample.getPage(1).setRotation(degrees(90));
  sample.getPage(1).setCropBox(15, 20, 570, 760);
  await (await chooser).setFiles({
    name: "decimals.pdf", mimeType: "application/pdf", buffer: Buffer.from(await sample.save()),
  });
  const title = laptop.getByRole("heading", { name: "decimals.pdf" });
  const alert = laptop.getByRole("alert");
  await expect(title.or(alert).first()).toBeVisible({ timeout: 15000 });
  if (await alert.isVisible()) throw Error("Worksheet import failed. " + (await alert.innerText()));
  await expect(title).toBeVisible();
  await laptop.getByText("Select area").click();
  const paper = laptop.locator(".page");
  await expect(laptop.locator(".page canvas")).toHaveCount(1);
  const b = (await paper.boundingBox())!;
  // Verify the target against the actual raster, independently of the overlay.
  const border = await laptop.locator(".page canvas").evaluate((canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext("2d")!;
    const rows = [];
    for (let y = 0; y < canvas.height; y++) {
      const pixel = ctx.getImageData(canvas.width / 2, y, 1, 1).data;
      if (pixel[0] < 200) rows.push((y * 800) / canvas.height);
    }
    return rows;
  });
  for (const y of [508, 700]) expect(border.some((row) => Math.abs(y - row) < 1)).toBe(true);
  await laptop.mouse.move(b.x + (44 * b.width) / 600, b.y + (508 * b.height) / 800);
  await laptop.mouse.down();
  await laptop.mouse.move(b.x + (556 * b.width) / 600, b.y + (700 * b.height) / 800);
  await laptop.mouse.up();
  await write(430);
  for (const zoom of [1, 1.25]) {
    const p = (await paper.boundingBox())!,
      m = (await ink.boundingBox())!;
    // A 4:3 source centered in the second 512 x 192 answer box.
    const errors = [
      m.x - p.x - (p.width * 172) / 600,
      m.y - p.y - (p.height * 508) / 800,
      m.width - (p.width * 256) / 600,
      m.height - (p.height * 192) / 800,
    ];
    console.log("zoom multiplier", zoom, "placement residuals (CSS px)", errors);
    expect(Math.max(...errors.map(Math.abs))).toBeLessThanOrEqual(2);
    if (zoom === 1) {
      await laptop.screenshot({ path: info.outputPath("worksheet.png") });
      await laptop.getByRole("button", { name: "Zoom in" }).click();
    }
  }
  for (const item of traffic) {
    if (item.startsWith("WS ")) {
      const message = JSON.parse(item.slice(3));
      expect(["arm", "finish", "pause", "resume", "saved"]).toContain(message.type);
      expect(Object.keys(message).sort()).toEqual(
        message.type === "arm"
          ? ["calibration", "commandId", "epoch", "group", "patch", "type"]
          : message.type === "saved"
            ? ["epoch", "group", "rev", "type"]
            : ["commandId", "epoch", "group", "type"],
      );
    } else if (!item.startsWith("GET blob:")) {
      expect(item.startsWith(`GET ${baseURL}/assets/`)).toBe(true);
      expect(item.slice(`GET ${baseURL}/assets/`.length)).toMatch(/^[\w.-]+ $/);
    }
    expect(item).not.toMatch(/decimals\.pdf|%PDF|Adding decimals/i);
  }
  // A new source and destination on the same worksheet retain the first layer.
  await laptop.getByText("Area coordinates").click();
  await laptop.locator('input[name="x"]').fill("44");
  await laptop.locator('input[name="y"]').fill("236");
  await laptop.locator('input[name="width"]').fill("512");
  await laptop.locator('input[name="height"]').fill("180");
  await laptop.getByText("Apply area").click();
  await laptop.getByRole("button", { name: "Fit" }).click();
  await laptop.getByLabel("Paper to capture").selectOption("Right half");
  await laptop.getByRole("button", { name: "Start ink" }).click();
  await expect(laptop.getByRole("status")).toHaveText("Ready · Write now");
  await expect(ink).toHaveCount(1);
  await expect(laptop.getByText("Saved on this device")).toBeVisible();
  await laptop.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      IDBObjectStore.prototype.put = put;
      throw new DOMException("Test active save failure", "QuotaExceededError");
    };
  });
  await phone.evaluate(() => (window as any).extraMarks());
  await expect(laptop.getByText("Retry save")).toBeVisible();
  await expect(phone.getByText("Paused · Uploads stopped")).toBeVisible();
  await laptop.getByText("Retry save").click();
  await expect(laptop.getByText("Saved on this device")).toBeVisible();
  await expect(ink).toHaveCount(2);
  const first = (await ink.first().boundingBox())!;
  const second = (await ink.last().boundingBox())!;
  expect(second.y + second.height).toBeLessThan(first.y);
  await expect
    .poll(() =>
      ink.last().evaluate((img: HTMLImageElement) => {
        if (img.naturalWidth !== 440 || img.naturalHeight !== 660) return false;
        const canvas = document.createElement("canvas");
        canvas.width = 440;
        canvas.height = 660;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, 440, 660).data;
        let count = 0;
        for (let i = 3; i < data.length; i += 4) {
          if (!data[i]) continue;
          const x = Math.floor(i / 4) % 440,
            y = Math.floor(i / 1760);
          if (x < 165 || x > 274 || y < 470 || y > 490) return false;
          count++;
        }
        return count > 100;
      }),
    )
    .toBe(true);
  await laptop.getByText("Finish ink").click();
  await expect(laptop.getByText("Paper aligned")).toBeVisible();
  await laptop.screenshot({ path: info.outputPath("reuse.png") });
  await expect(laptop.getByText("Saved on this device")).toBeVisible();
  await laptop.getByRole("button", { name: "Next PDF page" }).click();
  await expect(laptop.locator(".page canvas")).toHaveCount(1);
  await expect(ink).toHaveCount(0);
  const rotated = (await paper.boundingBox())!;
  expect(rotated.width / rotated.height).toBeCloseTo(760 / 570, 2);
  await laptop.getByRole("button", { name: "Start ink" }).click();
  await expect(laptop.getByRole("status")).toHaveText("Ready · Write now");
  await expect(laptop.getByRole("button", { name: "Select area" })).toBeDisabled();
  await phone.evaluate(() => (window as any).write(560));
  await expect(ink).toHaveCount(1);
  // A page change explicitly finishes this group and waits for its durable copy.
  await laptop.getByRole("button", { name: "Previous PDF page" }).click();
  await expect(laptop.getByRole("navigation", { name: "PDF pages" })).toContainText("Page 1 of 2");
  await expect(ink).toHaveCount(2);
  await expect(laptop.getByText("Saved on this device")).toBeVisible();
  await laptop.reload();
  await expect(laptop.locator(".page canvas")).toHaveCount(1);
  await expect(ink).toHaveCount(2);
  await laptop.getByRole("button", { name: "Next PDF page" }).click();
  await expect(ink).toHaveCount(1);
  await laptop.getByRole("button", { name: "Previous PDF page" }).click();
  await expect(ink).toHaveCount(2);
  await laptop.getByRole("button", { name: "Start ink" }).click();
  await expect(laptop.getByRole("status")).toHaveText("Ready · Write now");
  await phone.evaluate(() => (window as any).write(315));
  await expect(ink).toHaveCount(3);
  await expect(laptop.getByText("Saved on this device")).toBeVisible();
  await phone.getByRole("button", { name: "Stop" }).click();
  expect(await phone.evaluate(() => (window as any).track.readyState)).toBe("ended");
  await expect(laptop.getByRole("status")).toHaveText("Phone disconnected");
  await laptop.getByText("Finish ink").click();
  await expect(laptop.getByText(/Interrupted answer retained/)).toBeVisible();
  await expect(ink).toHaveCount(3);
  await laptop.getByText("End room").click();
  await expect(laptop.getByText("Pair phone", { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
  expect(timings.length).toBeGreaterThanOrEqual(5);
  console.log("Service receipt times (ms)", timings);
  await mobile.close();
});
