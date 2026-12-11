import { test, expect } from "@playwright/test";

test("a stale tab cannot overwrite a newer notebook and history survives reload", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await expect(page.getByText("Saved on this device")).toBeVisible();
  const other = await context.newPage();
  await other.goto("/");
  await expect(other.getByText("Saved on this device")).toBeVisible();
  await page.getByText("Add page").click();
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await other.getByText("Add page").click();
  await expect(other.getByRole("alert")).toContainText("another tab");
  await other.close();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(page.getByRole("button", { name: "Page 2" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await page.getByText("Manage notebook").click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByText("Delete notebook").click();
  await expect(page.getByRole("button", { name: "Page 2" })).toHaveCount(0);
});

test("a failed transaction keeps the pending page, offers PNG and retries", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      IDBObjectStore.prototype.put = put;
      throw new DOMException("Test quota exhausted", "QuotaExceededError");
    };
  });
  await page.getByText("Add page").click();
  await expect(page.getByRole("alert")).toContainText("QuotaExceededError");
  const warning = page.waitForEvent("dialog", { timeout: 5000 });
  const download = page.waitForEvent("download");
  const savePng = page.getByRole("button", { name: "Save PNG" }).click();
  const dialog = await warning;
  expect(dialog.message()).toContain("unsaved changes");
  await dialog.accept();
  await savePng;
  expect((await download).suggestedFilename()).toMatch(/\.png$/);
  await page.getByText("Retry save").click();
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Page 2" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});
