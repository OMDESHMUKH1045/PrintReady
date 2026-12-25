import test from "node:test";
import assert from "node:assert/strict";
import service, * as bundle from "../worker/index.js";

let visitor = 0;
const post = (path, body, { headers = {}, env = {} } = {}) =>
  service.fetch(
    new Request("https://local" + path, {
      method: "POST",
      headers: {
        "x-printready": "1",
        "x-sarvam-key": "test",
        // A new visitor each time keeps the rate limit out of unrelated tests.
        "x-printready-client": String(++visitor),
        ...headers,
      },
      body,
    }),
    env,
  );
const order = JSON.stringify({ text: "two copies" });
const chat = (content) =>
  Response.json({ choices: [{ message: { content } }] });
const wav = (size = 64) => {
  const bytes = new Uint8Array(size);
  bytes.set([82, 73, 70, 70]);
  return bytes;
};

test("status reports whether a key exists without revealing it", async () => {
  const get = async (env) =>
    (await service.fetch(new Request("https://local/api/status"), env)).text();
  assert.equal(await get({}), '{"ready":false,"locked":false}');
  // A key without an access code stays off rather than open to everyone.
  assert.equal(
    await get({ SARVAM_API_KEY: "secret-value" }),
    '{"ready":false,"locked":false}',
  );
  assert.equal(
    await get({
      SARVAM_API_KEY: "secret-value",
      PRINTREADY_ACCESS_CODE: "a-long-test-code",
    }),
    '{"ready":false,"locked":true}',
  );
});

test("scan decoders are served as WebAssembly with their licences", async () => {
  for (const name of ["jbig2", "openjpeg", "qcms_bg"]) {
    const r = await service.fetch(
      new Request(`https://local/vendor/${name}.wasm`),
    );
    assert.equal(r.headers.get("content-type"), "application/wasm");
    const bytes = Buffer.from(await r.arrayBuffer());
    assert.equal(bytes.subarray(0, 4).toString("latin1"), "\0asm");
    assert.ok(WebAssembly.validate(bytes));
  }
  for (const name of ["JBIG2", "OPENJPEG", "QCMS"])
    assert.equal(
      (
        await service.fetch(
          new Request(`https://local/vendor/LICENSE_${name}.txt`),
        )
      ).status,
      200,
    );
});

test("pages carry security headers and unknown paths return 404", async () => {
  const r = await service.fetch(new Request("https://local/"));
  assert.match(r.headers.get("content-security-policy"), /connect-src 'self'/);
  assert.equal(r.headers.get("x-content-type-options"), "nosniff");
  for (const path of ["/.env", "/toString", "/server.mjs"])
    assert.equal(
      (await service.fetch(new Request("https://local" + path))).status,
      404,
    );
});

test("invalid requests never reach Sarvam", async (t) => {
  const mock = t.mock.method(globalThis, "fetch", async () => {
    throw Error("unexpected network call");
  });
  assert.equal(
    (await post("/api/plan", order, { headers: { "x-printready": "0" } }))
      .status,
    400,
  );
  assert.equal((await post("/api/other", order)).status, 400);
  assert.equal(
    (await post("/api/plan", JSON.stringify({ text: "x".repeat(1501) })))
      .status,
    422,
  );
  assert.equal((await post("/api/plan", "{}")).status, 422);
  assert.equal((await post("/api/plan", "not json")).status, 502);
  assert.equal((await post("/api/listen", new Uint8Array(64))).status, 422);
  assert.equal((await post("/api/listen", wav(970001))).status, 422);
  assert.equal(
    (
      await post("/api/plan", order, {
        headers: { "content-length": "1600001" },
      })
    ).status,
    413,
  );
  assert.equal(mock.mock.callCount(), 0);
});

test("planning uses Sarvam 105B and accepts JSON wrapped in prose", async (t) => {
  const mock = t.mock.method(globalThis, "fetch", async () =>
    chat('Here you go:\n```json\n{"copies":2,"questions":[]}\n```'),
  );
  const r = await post("/api/plan", order);
  assert.deepEqual(await r.json(), { copies: 2, questions: [] });
  const [url, options] = mock.mock.calls[0].arguments;
  assert.equal(url, "https://api.sarvam.ai/v2/chat/completions");
  assert.equal(JSON.parse(options.body).model, "sarvam-105b");
  assert.equal(options.headers["api-subscription-key"], "test");
});

test("transcription sends WAV audio to Saaras", async (t) => {
  const mock = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ transcript: "do copies" }),
  );
  const r = await post("/api/listen", wav());
  assert.deepEqual(await r.json(), { text: "do copies" });
  const [url, { body }] = mock.mock.calls[0].arguments;
  assert.equal(url, "https://api.sarvam.ai/speech-to-text");
  assert.equal(body.get("model"), "saaras:v4");
  assert.equal(body.get("mode"), "codemix");
  assert.equal(body.get("file").type, "audio/wav");
});

test("upstream failures become safe, actionable errors", async (t) => {
  let respond;
  t.mock.method(globalThis, "fetch", async () => respond());
  for (respond of [
    () => new Response("upstream detail", { status: 429 }),
    () => chat("I cannot help with that."),
    () => chat(null),
    () => Response.json({}),
    () => {
      throw new DOMException("timed out", "TimeoutError");
    },
  ]) {
    const r = await post("/api/plan", order);
    assert.equal(r.status, 502);
    const { error } = await r.json();
    assert.ok(error);
    assert.ok(!error.includes("upstream detail"));
  }
});

test("the bundle exports only what a Worker host accepts", () => {
  assert.deepEqual(Object.keys(bundle).sort(), ["UsageLimiter", "default"]);
});
