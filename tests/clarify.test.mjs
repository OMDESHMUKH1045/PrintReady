import test from "node:test";
import assert from "node:assert/strict";
import { copyNumber, draft, resolve, recordSetting } from "../src/clarify.mjs";
import { apply } from "../src/core.mjs";
import { languages } from "../src/languages.mjs";
const state = { pages: [1, 2, 3].map((id) => ({ id, rotation: 0 })) };
const plan = {
  order: [1, 2, 3],
  colour: [1],
  front: [2],
  rotate: [],
  copies: 2,
  duplex: true,
  binding: "spiral",
  questions: [],
};

test("a decision only changes its field and preserves the initial plan", () => {
  const job = draft(state, { ...plan, needs: ["colour", "copies", "colour"] });
  assert.deepEqual(job.pending, ["copies", "colour"]);
  const second = resolve(state, job, 12);
  assert.deepEqual(second.pending, ["colour"]);
  assert.throws(() => apply(state, second.plan));
  const result = resolve(state, second, [2, 3]);
  assert.deepEqual(result.plan, { ...plan, copies: 12, colour: [2, 3] });
  assert.equal(job.plan.copies, 2);
  assert.equal(state.pages[0].colour, undefined);
  assert.deepEqual(result.pending, []);
});

test("remove first, prune dependent sets, retain original ids, never remove everything", () => {
  const job = draft(state, {
    ...plan,
    rotate: [2],
    needs: ["front", "remove", "rotate", "duplex", "binding"],
  });
  for (const ids of [[1, 2, 3], [2, 2], [4], null])
    assert.throws(() => resolve(state, job, ids));
  let next = resolve(state, job, [2]);
  assert.deepEqual(next.plan.order, [1, 3]);
  assert.deepEqual(next.plan.front, []);
  assert.deepEqual(next.plan.rotate, []);
  for (const answer of [false, "staple", [3], [1]])
    next = resolve(state, next, answer);
  assert.deepEqual(next.pending, []);
  assert.deepEqual(next.plan, {
    ...plan,
    order: [1, 3],
    front: [3],
    rotate: [1],
    duplex: false,
    binding: "staple",
  });
});

test("unknown decisions, unresolved questions and unsafe values fail closed", () => {
  for (const needs of ["copies", null, ["__proto__"], ["order"], [{}]]) {
    assert.throws(() => draft(state, { ...plan, needs }));
  }
  assert.throws(() => apply(state, { ...plan, needs: ["colour"] }));
  assert.throws(
    () => draft(state, { ...plan, questions: ["Which file?"] }),
    /Which file/,
  );
  assert.throws(() =>
    draft(state, { ...plan, needs: ["remove"], order: [1, 2] }),
  );
  for (const [key, value] of [
    ["colour", [4]],
    ["copies", 0],
    ["copies", 100],
    ["binding", "glue"],
    ["duplex", "yes"],
    ["rotate", [1, 1]],
  ]) {
    assert.throws(() =>
      resolve(state, draft(state, { ...plan, needs: [key] }), value),
    );
  }
});

test("exact command conflicts do not silently use the last value", () => {
  const seen = new Map(),
    copy = { ...plan };
  for (const n of [3, 3]) recordSetting(copy, seen, "copies", n);
  assert.equal(copy.needs, undefined);
  for (const n of [2, 4]) recordSetting(copy, seen, "copies", n);
  assert.deepEqual(copy.needs, ["copies"]);
});

test("every customer locale supplies complete decisions, examples and quote labels", () => {
  assert.equal(Object.keys(languages).length, 11);
  for (const l of Object.values(languages)) {
    assert.equal(l.labels.length, 5);
    assert.equal(Object.keys(l.questions).length, 7);
    for (const v of [
      ...Object.values(l),
      ...Object.values(l.questions),
      ...l.labels,
    ])
      assert.ok(v);
    assert.notEqual(l.sample, l.unclear);
  }
});
test("copy counts accept local digits but reject fractions, signs and invalid bounds", () => {
  for (const pair of [
    "12",
    "१२",
    "১২",
    "੧੨",
    "૧૨",
    "୧୨",
    "௧௨",
    "౧౨",
    "೧೨",
    "൧൨",
  ])
    assert.equal(copyNumber(pair), 12);
  for (const invalid of ["०", "100", "1.5", "-2", "1e1", ""])
    assert.equal(copyNumber(invalid), undefined);
});
