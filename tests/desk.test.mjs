import test from "node:test";
import assert from "node:assert/strict";
import { fresh, layout, quote, parseRange, apply } from "../src/core.mjs";
import service from "../worker/index.js";
const rates = { colour: 10, mono: 2, spiral: 35, none: 0, staple: 5 };
const s = {
  ...fresh(),
  pages: [1, 2, 3, 4, 5, 6].map((id) => ({ id, rotation: 0 })),
};
const plan = {
  order: [1, 2, 3, 4, 5, 6],
  front: [],
  colour: [1, 2],
  rotate: [],
  questions: [],
  duplex: true,
  copies: 2,
  binding: "spiral",
};
test("mixed sample quote", () =>
  assert.deepEqual(quote(apply(s, plan), rates), {
    colour: 4,
    mono: 8,
    blank: 0,
    sheets: 6,
    sum: 126,
  }));
test("certificate starts on front and blank sides are free", () => {
  let job = apply(s, { ...plan, front: [2] });
  assert.deepEqual(
    layout(job).map((p) => p?.id),
    [1, undefined, 2, 3, 4, 5, 6, undefined],
  );
  assert.equal(quote(job, rates).sum, 126);
});
test("single-sided ignores front markers", () =>
  assert.equal(
    quote(apply(s, { ...plan, front: [2], duplex: false }), rates).sheets,
    12,
  ));
test("removing duplicate pads end for two copies", () =>
  assert.deepEqual(
    quote(apply(s, { ...plan, order: [1, 2, 3, 4, 5] }), rates),
    { colour: 4, mono: 6, blank: 2, sheets: 6, sum: 122 },
  ));
test("page ranges", () => {
  assert.deepEqual(parseRange("1, 2–4,3", 6), [1, 2, 3, 4]);
  for (let x of ["0", "1-7", "4-1", "2.3"])
    assert.throws(() => parseRange(x, 6));
});
test("reject incorrect plans", () => {
  for (let bad of [
    { order: [1, 1] },
    { order: [7] },
    { colour: [0] },
    { binding: "other" },
    { copies: -1 },
    { duplex: "no" },
    { questions: ["Which page?"] },
  ])
    assert.throws(() => apply(s, { ...plan, ...bad }));
});
test("server blocks unauthenticated AI access", async () => {
  let r = await service.fetch(
    new Request("https://local/api/plan", {
      method: "POST",
      headers: { "x-printready": "1" },
    }),
  );
  assert.equal(r.status, 401);
});
test("browser assets available", async () => {
  for (let file of [
    "",
    "app.mjs",
    "vendor/pdf.min.mjs",
    "vendor/pdf.worker.min.mjs",
  ])
    assert.equal(
      (await service.fetch(new Request("https://local/" + file))).status,
      200,
    );
});
import { spokenQuote } from "../src/core.mjs";
test("speech uses private model and distinct voices, preserving the quoted total", async (t) => {
  const job = apply(s, plan),
    q = quote(job, rates);
  const voices = new Set();
  const configured = {
    SARVAM_TTS_MODEL: "test-model",
    SARVAM_TTS_VOICE_EN: "voice-en",
    SARVAM_TTS_VOICE_HI: "voice-hi",
    SARVAM_TTS_VOICE_MR: "voice-mr",
  };
  const send = (data, env = configured) =>
    service.fetch(
      new Request("https://localhost/api/speak", {
        method: "POST",
        headers: { "x-printready": "1", "x-sarvam-key": "test" },
        body: JSON.stringify(data),
      }),
      env,
    );
  const mock = t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.equal(url, "https://api.sarvam.ai/text-to-speech");
    const body = JSON.parse(opts.body);
    assert.equal(body.model, "test-model");
    assert.equal(body.output_audio_codec, "wav");
    assert.ok(body.text.includes("126"));
    voices.add(body.speaker);
    return Response.json({ audios: ["sample"] });
  });
  for (const language of ["en-IN", "hi-IN", "mr-IN"]) {
    const text = spokenQuote(job, q, language);
    const r = await send({ text, language, model: "ignored" });
    assert.equal((await r.json()).audio, "sample");
    assert.equal(
      JSON.parse(mock.mock.calls.at(-1).arguments[1].body).language_code,
      language,
    );
  }
  assert.equal(voices.size, 3);
  assert.equal((await send({ text: "x".repeat(501) })).status, 422);
  assert.equal(
    (await send({ text: "hello", language: "unknown" })).status,
    422,
  );
  assert.equal((await send({ text: "hello" }, {})).status, 503);
  assert.equal(
    (await send({ text: "hello" }, { SARVAM_TTS_MODEL: "test-model" })).status,
    503,
  );
  assert.equal(mock.mock.callCount(), 3);
});
