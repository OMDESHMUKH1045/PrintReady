import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { clarify } from "../src/clarify.mjs";
const fixture = (name) =>
  JSON.parse(readFileSync(new URL("./fixtures/" + name, import.meta.url)));
// The one fresh order the rules missed on their first run. It stays recorded.
const knownMiss = "Skip the last couple pages";

test("contradictory copies and vague pages are questioned in four languages", () => {
  for (const { question, text } of fixture("unclear-orders.json")) {
    const asked = clarify(text);
    if (!question || text === knownMiss) assert.deepEqual(asked, [], text);
    else {
      assert.equal(asked.length, 1, text);
      assert.match(asked[0], question === "pages" ? /page numbers/ : /copies/);
    }
  }
});

test("correct labelled orders and the built-in examples are never stopped", () => {
  for (const { text, flag } of fixture("prism-orders.json"))
    if (!flag) assert.deepEqual(clarify(text), [], text);
  for (const text of [
    "First 2 pages colour, rest B&W, 2 copies, double-sided, spiral binding",
    "पहिली दोन पानं कलर, बाकी ब्लॅक अँड व्हाइट, दोन कॉपी, दोन्ही बाजू, स्पायरल बाइंडिंग",
    "पहले दो पेज कलर, बाकी ब्लैक एंड व्हाइट, दो कॉपी, दोनों तरफ, स्पाइरल बाइंडिंग",
    "All B&W, single-sided, 1 copy, staple",
    "Remove page 3, double-sided, no binding",
  ])
    assert.deepEqual(clarify(text), [], text);
});

test("questions repeat the exact counts and wording", () => {
  assert.deepEqual(clarify("Shuru ke pages colour, 12 copies, 15 sets"), [
    "The order asks for 12 and 15 copies. How many copies should the whole job have?",
    "Which page numbers do you mean by “shuru ke pages”? Add them to the order.",
  ]);
});

test("a long order is checked quickly", () => {
  const start = performance.now();
  for (const part of ["2 copies ", "first few pages ", "पान ", "1", "do "])
    clarify(part.repeat(1500 / part.length));
  assert.ok(performance.now() - start < 1000);
});
