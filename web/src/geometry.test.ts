import { expect, test } from "vitest";
import { fit, relative, percent } from "./geometry";
test("center without stretching in an asymmetric answer box", () => {
  expect(fit([400, 200], { x: 90, y: 300, width: 180, height: 120 })).toEqual({
    x: 90,
    y: 315,
    width: 180,
    height: 90,
  });
});
test("portrait footprint stays fixed across fractional zoom", () => {
  const page = { x: 0, y: 0, width: 600, height: 800 };
  const target = fit([300, 600], { x: 44, y: 500, width: 512, height: 192 });
  expect(target).toEqual({ x: 252, y: 500, width: 96, height: 192 });
  expect(percent(target, page).left).toBe("42%");
  for (const zoom of [0.5, 1, 1.375, 2]) {
    expect(
      relative(12 + 252 * zoom, 8 + 500 * zoom, {
        left: 12,
        top: 8,
        width: 600 * zoom,
        height: 800 * zoom,
      } as DOMRect),
    ).toEqual([0.42, 0.625]);
  }
});
