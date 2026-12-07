export type Box = { x: number; y: number; width: number; height: number };
export type Point = [number, number];
export function fit([w, h]: Point, box: Box): Box {
  const scale = Math.min(box.width / w, box.height / h);
  const width = w * scale,
    height = h * scale;
  return {
    x: box.x + (box.width - width) / 2,
    y: box.y + (box.height - height) / 2,
    width,
    height,
  };
}
export function relative(x: number, y: number, b: DOMRect): Point {
  const clamp = (n: number) => Math.min(1, Math.max(0, n));
  return [clamp((x - b.left) / b.width), clamp((y - b.top) / b.height)];
}
export function percent(box: Box, page: Box) {
  return {
    left: (100 * box.x) / page.width + "%",
    top: (100 * box.y) / page.height + "%",
    width: (100 * box.width) / page.width + "%",
    height: (100 * box.height) / page.height + "%",
  };
}
