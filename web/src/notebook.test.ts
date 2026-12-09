import { describe, expect, it } from "vitest";
import {
  board,
  commit,
  constrain,
  editLayers,
  emptyPage,
  finish,
  newBook,
  receive,
  travel,
  type Book,
} from "./notebook";

function armed(): Book {
  const b = newBook();
  return {
    ...b,
    active: {
      group: "g",
      pageId: b.pages[0].id,
      box: board,
      patch: [0, 0, 880, 660],
      rev: 0,
      mask: null,
      calibration: "c",
      baseline: "b",
    },
  };
}
const message = { group: "g", calibration: "c", baseline: "b", rev: 2 };
const mask = new Blob(["ink"]);
describe("local notebook", () => {
  it("rejects cross-target, stale and post-finish masks", () => {
    const b = receive(armed(), message, mask);
    for (const change of [
      { group: "old" },
      { baseline: "old" },
      { calibration: "old" },
      { rev: 1 },
      { rev: 2 },
    ])
      expect(receive(b, { ...message, ...change }, new Blob())).toBe(b);
    const done = finish(b, true);
    expect(done.pages[0].layers[0].incomplete).toBe(true);
    expect(receive(done, { ...message, rev: 3 }, mask)).toBe(done);
    expect(travel(done, true).pages[0].layers).toHaveLength(0);
  });
  it("restores twenty actions through a structured clone and clears divergent redo", () => {
    let b = finish(receive(armed(), message, mask), false);
    for (let i = 1; i <= 20; i++)
      b = editLayers(b, "move", [{ ...b.pages[0].layers[0], box: { ...board, x: i } }]);
    for (let i = 0; i < 20; i++) b = travel(b, true);
    expect(b.pages[0].layers[0].box.x).toBe(0);
    b = structuredClone(b);
    for (let i = 0; i < 20; i++) b = travel(b, false);
    expect(b.pages[0].layers[0].box.x).toBe(20);
    b = editLayers(travel(b, true), "delete", []);
    expect(travel(b, false)).toBe(b);
  });
  it("keeps page identity and aspect ratio across edits", () => {
    const b = finish(receive(armed(), message, mask), false);
    const two = commit(b, "page", [...b.pages, emptyPage()], 1);
    expect(travel(two, true).pages).toEqual(b.pages);
    expect(constrain({ x: -50, y: 1190, width: 5000, height: 10 }, board, 2)).toEqual({
      x: 0,
      y: 750,
      width: 900,
      height: 450,
    });
  });
});
