import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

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
  const laptop = page;
  await laptop.addInitScript(() => {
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
    if (x === 180) {
      await phone.evaluate(() => (window as any).coverCorner(true));
      await expect(phone.getByText(/Bring dot 4 back/)).toBeVisible();
    }
    await phone.evaluate((x) => (window as any).write(x), x);
    if (x === 180) await phone.evaluate(() => (window as any).coverCorner(false));
    await expect(laptop.getByRole("status")).toHaveText("Live · Ink detected");
    if (x === 180) await phone.screenshot({ path: info.outputPath("live.png") });
    await expect
      .poll(() =>
        ink
          .evaluate((img: HTMLImageElement) => {
            if (!img.naturalWidth) return 0;
            const canvas = document.createElement("canvas");
            canvas.width = img.naturalWidth;
            canvas.height = img.naturalHeight;
            const ctx = canvas.getContext("2d")!;
            ctx.drawImage(img, 0, 0);
            return ctx
              .getImageData(0, 0, canvas.width, canvas.height)
              .data.filter((v, i) => i % 4 === 3 && v > 128).length;
          })
          .catch(() => 0),
      )
      .toBeGreaterThan(400);
    await laptop.getByText("Finish ink").click();
    await expect(laptop.getByText("Paper aligned")).toBeVisible();
  }
  await write(180);
  await laptop.screenshot({ path: info.outputPath("board.png") });
  laptop.on("dialog", (dialog) => dialog.accept());
  traffic.length = 0;
  await laptop.locator("input[type=file]").setInputFiles("assets/sample/decimals.pdf");
  await expect(laptop.getByText("decimals.pdf")).toBeVisible();
  await laptop.getByText("Select area").click();
  const paper = laptop.locator(".page");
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
      expect(["arm", "finish"]).toContain(message.type);
      expect(Object.keys(message).sort()).toEqual(
        message.type === "arm"
          ? ["calibration", "epoch", "group", "type"]
          : ["epoch", "group", "type"],
      );
    } else if (!item.startsWith("GET blob:")) {
      expect(item).toMatch(/^GET https:\/\/127\.0\.0\.1:18443\/assets\/[\w.-]+ $/);
    }
    expect(item).not.toMatch(/decimals\.pdf|%PDF|Adding decimals/i);
  }
  await phone.getByRole("button", { name: "Stop" }).click();
  expect(await phone.evaluate(() => (window as any).track.readyState)).toBe("ended");
  await expect(laptop.getByText("Phone disconnected")).toBeVisible();
  await laptop.getByText("End room").click();
  await expect(laptop.getByText("Pair phone", { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
  expect(timings.length).toBeGreaterThanOrEqual(5);
  console.log("Service receipt times (ms)", timings);
  await mobile.close();
});
