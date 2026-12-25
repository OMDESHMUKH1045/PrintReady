import test from "node:test";
import assert from "node:assert/strict";
import { fresh, layout, makePDF, parseRange, quote } from "../src/core.mjs";

const face = (byte) => ({
  width: 2,
  height: 3,
  data: new Uint8Array([0xff, 0xd8, byte, 0xff, 0xd9]),
});
const rates = { colour: 10, mono: 2, spiral: 35, none: 0, staple: 5 };

test("exported PDF has one A4 page per side and a valid cross-reference table", async () => {
  const blob = makePDF([face(1), face(2), face(3)]);
  assert.equal(blob.type, "application/pdf");
  const pdf = Buffer.from(await blob.arrayBuffer());
  const text = pdf.toString("latin1");
  assert.ok(text.startsWith("%PDF-1.4"));
  assert.ok(text.endsWith("%%EOF"));
  assert.match(text, /\/Type \/Pages \/Count 3 /);
  assert.equal(text.match(/\/MediaBox \[0 0 595 842\]/g).length, 3);

  const start = Number(text.match(/startxref\n(\d+)/)[1]);
  assert.equal(text.slice(start, start + 4), "xref");
  const offsets = [...text.slice(start).matchAll(/^(\d{10}) 00000 n $/gm)];
  assert.equal(offsets.length, 11);
  offsets.forEach(([, offset], i) =>
    assert.ok(text.startsWith(i + 1 + " 0 obj\n", Number(offset))),
  );
});

test("JPEG bytes survive export unchanged", async () => {
  const image = face(0x80);
  const pdf = Buffer.from(await makePDF([image]).arrayBuffer());
  assert.ok(pdf.includes(Buffer.from(image.data)));
});

test("an empty job costs nothing, even with binding selected", () => {
  const q = quote({ ...fresh(), binding: "spiral", copies: 3 }, rates);
  assert.deepEqual(q, { colour: 0, mono: 0, blank: 0, sheets: 0, sum: 0 });
});

test("fractional rates round to whole paise", () => {
  const pages = [1, 2, 3].map((id) => ({ id }));
  const q = quote({ ...fresh(), pages }, { ...rates, mono: 0.1 });
  assert.equal(q.sum, 0.3);
});

test("consecutive fresh-sheet pages each start on a front side", () => {
  const pages = [1, 2, 3].map((id) => ({ id, front: true }));
  const sides = layout({ ...fresh(), pages });
  assert.deepEqual(
    sides.map((p) => p?.id ?? null),
    [1, null, 2, null, 3, null],
  );
  assert.equal(quote({ ...fresh(), pages }, rates).blank, 3);
});

test("ranges reject empty and malformed input", () => {
  for (const bad of ["", ",", "1,", "a", "1-2-3", "-1", "1 2"])
    assert.throws(() => parseRange(bad, 6), bad);
  assert.deepEqual(parseRange(" 6 , 1 - 2 ", 6), [6, 1, 2]);
});
