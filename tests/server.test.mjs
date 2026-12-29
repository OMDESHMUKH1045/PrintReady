import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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

const settings = {
  order: [1, 2],
  colour: [2],
  front: [],
  rotate: [],
  copies: 1,
  duplex: true,
  binding: "none",
};
const check = {
  text: "Two copies",
  current: settings,
  proposed: { ...settings, copies: 2 },
};
const ink = { consent: true, image: "data:image/jpeg;base64,/9j/4AAQ" };
const translation = {
  language: "mr-IN",
  binding: "spiral",
  duplex: true,
  blank: true,
};
const confirmation = {
  "hi-IN": "कृपया प्रिंट करने से पहले प्रिंट सेटिंग्स और अनुमानित कुल कीमत जाँच लें।",
  "mr-IN": "कृपया प्रिंट करण्यापूर्वी प्रिंट सेटिंग्ज आणि अंदाजित एकूण रक्कम तपासून घ्या.",
};
const send = (route, data, options) =>
  post("/api/" + route, JSON.stringify(data), options);

test("optional tools require authentication, valid plans and explicit preview consent", async (t) => {
  const mock = t.mock.method(globalThis, "fetch", async () =>
    Response.json({}),
  );
  for (const [route, data] of Object.entries({
    ink,
    check,
    translate: translation,
  })) {
    assert.equal(
      (await send(route, data, { headers: { "x-sarvam-key": "" } })).status,
      401,
    );
  }
  for (const [route, data] of [
    ["ink", { ...ink, consent: false }],
    ["ink", { ...ink, image: "https://example.org/image" }],
    ["ink", { ...ink, image: ink.image + "A".repeat(400000) }],
    ["check", { ...check, proposed: { ...settings, order: [1, 3] } }],
    ["check", { ...check, proposed: { ...settings, copies: 0 } }],
    ["translate", { ...translation, language: "fr-FR" }],
  ])
    assert.equal((await send(route, data)).status, 422);
  assert.equal(mock.mock.callCount(), 0);
});

test("Prism and Clef use fixed questions, strip unrelated fields and validate every score", async (t) => {
  const mock = t.mock.method(globalThis, "fetch", async (url, opts) => {
    const request = JSON.parse(opts.body);
    return Response.json({
      answers: Object.fromEntries(
        Object.keys(request.questions).map((id) => [
          id,
          { type: "noul", noul: 0.85 },
        ]),
      ),
    });
  });
  const result = await send("check", {
    ...check,
    current: { ...settings, name: "private.pdf" },
    model: "other",
  });
  assert.deepEqual(await result.json(), {
    scores: {
      pages: 0.85,
      ink: 0.85,
      copies: 0.85,
      duplex: 0.85,
      front: 0.85,
      binding: 0.85,
    },
  });
  const [url, opts] = mock.mock.calls[0].arguments;
  assert.equal(url, "https://api.sarvam.ai/v2/systemone");
  assert.equal(opts.headers["api-subscription-key"], "test");
  const body = JSON.parse(opts.body);
  assert.equal(body.model, "sarvam-prism");
  assert.deepEqual(body.state, { text: check.text });
  assert.ok(!JSON.stringify(body).includes("private.pdf"));
  assert.equal(body.questions.ink.type, "noul");
  assert.deepEqual(
    await (await send("ink", { ...ink, filename: "private.pdf" })).json(),
    { scores: { colour: 0.85 } },
  );
  const visual = JSON.parse(mock.mock.calls[1].arguments[1].body);
  assert.equal(visual.model, "clef");
  assert.deepEqual(visual.images, [ink.image]);
  assert.ok(!JSON.stringify(visual).includes("private.pdf"));
  mock.mock.mockImplementation(async () =>
    Response.json({ answers: { colour: { type: "noul", noul: 1.5 } } }),
  );
  assert.equal((await send("ink", ink)).status, 502);
  assert.equal((await send("check", check)).status, 502);
});

test("Translate receives finishing prose without prices, files or customer text", async (t) => {
  const mock = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ translated_text: "दोन्ही बाजूंनी छापा." }),
  );
  const result = await send("translate", {
    ...translation,
    input: "private.pdf ₹233",
  });
  assert.deepEqual(await result.json(), {
    text: "दोन्ही बाजूंनी छापा. " + confirmation["mr-IN"],
  });
  const [url, opts] = mock.mock.calls[0].arguments;
  assert.equal(url, "https://api.sarvam.ai/translate");
  const request = JSON.parse(opts.body);
  assert.equal(request.model, "sarvam-translate:v1");
  assert.equal(request.target_language_code, "mr-IN");
  assert.match(request.input, /both sides.*blank.*spiral/);
  assert.doesNotMatch(request.input, /private|₹|233/);
  assert.doesNotMatch(request.input, /confirm|estimate/i);
  mock.mock.mockImplementation(async () =>
    Response.json({ translated_text: "₹९९९" }),
  );
  assert.equal(
    (await send("translate", { ...translation, language: "hi-IN" })).status,
    502,
  );
});

test("Prism judges each setting separately and names the proposed value", async (t) => {
  let questions;
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    questions = JSON.parse(opts.body).questions;
    return Response.json({
      answers: Object.fromEntries(
        Object.keys(questions).map((id) => [id, { type: "noul", noul: 1 }]),
      ),
    });
  });
  const ask = async (change) => {
    const proposed = { ...settings, ...change };
    const r = await send("check", { ...check, proposed });
    assert.equal(r.status, 200);
    return Object.fromEntries(
      Object.entries(questions).map(([id, q]) => [id, q.instructions]),
    );
  };
  const same = await ask({});
  assert.deepEqual(Object.keys(same), [
    "pages",
    "ink",
    "copies",
    "duplex",
    "front",
    "binding",
  ]);
  for (const text of Object.values(same))
    assert.match(text, /answer yes, because nothing changes/);
  // Changing one setting must not alter the question about any other.
  for (const [id, change, value] of [
    ["pages", { order: [2, 1] }, "Proposed: pages 2, 1, rotated pages none."],
    ["pages", { rotate: [2] }, "Proposed: pages 1, 2, rotated pages 2."],
    [
      "ink",
      { colour: [1] },
      "Before: colour pages 2. Proposed: colour pages 1.",
    ],
    ["copies", { copies: 12 }, "Before: 1. Proposed: 12."],
    ["duplex", { duplex: false }, "Proposed: single-sided."],
    ["front", { front: [2] }, "Before: pages none. Proposed: pages 2."],
    ["binding", { binding: "staple" }, "Proposed: stapled."],
  ]) {
    const next = await ask(change);
    assert.ok(next[id].includes(value), next[id]);
    assert.match(next[id], /answer no, because the plan changes it/);
    for (const other of Object.keys(same))
      if (other !== id) assert.equal(next[other], same[other]);
  }
});

test("a Prism reply without every setting is refused", async (t) => {
  const answer = { type: "noul", noul: 1 };
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      answers: {
        pages: answer,
        ink: answer,
        copies: answer,
        finishing: answer,
      },
    }),
  );
  assert.equal((await send("check", check)).status, 502);
});

test("translated quotes always end with the fixed confirmation", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ translated_text: " अनुवाद. " }),
  );
  for (const language of Object.keys(confirmation))
    for (const binding of ["none", "staple", "spiral"])
      for (const duplex of [true, false]) {
        const data = { ...translation, language, binding, duplex };
        const { text } = await (await send("translate", data)).json();
        assert.equal(text, "अनुवाद. " + confirmation[language]);
        assert.doesNotMatch(text, /\p{N}/u);
      }
});

test("the labelled Prism orders are valid requests", async (t) => {
  t.mock.method(globalThis, "fetch", async (url, opts) =>
    Response.json({
      answers: Object.fromEntries(
        Object.keys(JSON.parse(opts.body).questions).map((id) => [
          id,
          { type: "noul", noul: 1 },
        ]),
      ),
    }),
  );
  const orders = JSON.parse(
    readFileSync(new URL("./fixtures/prism-orders.json", import.meta.url)),
  );
  const current = {
    ...settings,
    order: [1, 2, 3, 4, 5],
    colour: [],
    duplex: false,
  };
  assert.equal(orders.filter(({ set }) => set === "original").length, 12);
  for (const { name, text, plan, flag } of orders) {
    const proposed = { ...current, ...plan };
    const r = await send("check", { text, current, proposed });
    assert.equal(r.status, 200, name);
    if (flag) assert.ok(flag in (await r.json()).scores, name);
  }
});

test("all ten translation targets have fixed closings and reject unknown language types", async (t) => {
  const { languages } = await import("../src/languages.mjs");
  const sent = [];
  t.mock.method(globalThis, "fetch", async (_, options) => {
    sent.push(JSON.parse(options.body));
    return Response.json({ translated_text: "Translated." });
  });
  for (const [language, l] of Object.entries(languages)) {
    if (language === "en-IN") continue;
    const r = await send("translate", { ...translation, language });
    assert.equal((await r.json()).text, "Translated. " + l.confirmation);
    assert.equal(sent.at(-1).target_language_code, language);
  }
  for (const language of [
    "en-IN",
    ["hi-IN"],
    "constructor",
    "__proto__",
    "or-IN",
  ])
    assert.equal(
      (await send("translate", { ...translation, language })).status,
      422,
    );
  assert.equal(sent.length, 10);
});

test("Prism receives only validated confirmations, keeping all six independent scores", async (t) => {
  let body;
  t.mock.method(globalThis, "fetch", async (_, options) => {
    body = JSON.parse(options.body);
    return Response.json({
      answers: Object.fromEntries(
        Object.keys(body.questions).map((k) => [k, { type: "noul", noul: 1 }]),
      ),
    });
  });
  assert.equal(
    (await send("check", { ...check, confirmed: ["copies", "colour"] })).status,
    200,
  );
  assert.match(body.state.text, /copies = 2/);
  assert.equal(Object.keys(body.questions).length, 6);
  assert.equal(
    (await send("check", { ...check, confirmed: ["arbitrary text"] })).status,
    422,
  );
});

test("Dictate keeps both versions, bounds the clip and handles fallback", async (t) => {
  let response = {
    text: "2 copies, duplex",
    transcript: "two copies um duplex",
  };
  const mock = t.mock.method(globalThis, "fetch", async () =>
    Response.json(response),
  );
  assert.equal((await post("/api/dictate", wav(970001))).status, 422);
  assert.equal((await post("/api/dictate", new Uint8Array(4))).status, 422);
  assert.equal(mock.mock.calls.length, 0);
  assert.deepEqual(await (await post("/api/dictate", wav())).json(), {
    text: response.transcript,
    clean: response.text,
  });
  const [url, { body }] = mock.mock.calls[0].arguments;
  assert.equal(url, "https://api.sarvam.ai/v2/dictate");
  assert.equal(body.get("file").type, "audio/wav");
  assert.equal(JSON.parse(body.get("style")).preset, "clean");
  assert.equal(body.get("mode"), "codemix");
  response.degraded = true;
  assert.deepEqual(await (await post("/api/dictate", wav())).json(), {
    text: response.transcript,
  });
  response.transcript = " ";
  assert.equal((await post("/api/dictate", wav())).status, 502);
});
test("Document AI needs explicit consent, polls the created job and returns only complete instructions", async (t) => {
  const img = new Uint8Array(50);
  img.set([255, 216, 255]);
  img.set([255, 217], 48);
  const headers = { "content-type": "image/jpeg", "x-slip-consent": "yes" };
  let status = "completed",
    id = "job_8-1";
  const mock = t.mock.method(globalThis, "fetch", async (url) => {
    if (url.endsWith("/extract"))
      return Response.json({ job_id: id, status: "pending" });
    if (url.endsWith("/status")) return Response.json({ status });
    return Response.json({
      status,
      result: { instructions: " 2 copies ", private: "omit" },
    });
  });
  assert.equal((await post("/api/slip", img)).status, 422);
  assert.equal((await post("/api/slip", wav(), { headers })).status, 422);
  assert.equal(mock.mock.callCount(), 0);
  assert.deepEqual(await (await post("/api/slip", img, { headers })).json(), {
    text: "2 copies",
  });
  assert.deepEqual(
    mock.mock.calls.map((c) => c.arguments[0]),
    ["extract", id + "/status", id + "/results"].map(
      (path) => "https://api.sarvam.ai/doc-ai/v1/job/" + path,
    ),
  );
  const body = mock.mock.calls[0].arguments[1].body;
  assert.equal(body.get("file").name, "instructions.jpg");
  assert.ok(JSON.parse(body.get("schema")).properties.instructions);
  status = "partially_completed";
  assert.equal((await post("/api/slip", img, { headers })).status, 502);
  id = "../bad";
  assert.equal((await post("/api/slip", img, { headers })).status, 502);
  assert.equal(mock.mock.callCount(), 6);
});
test("Bulbul reads translated quotes with an allowlisted language and server-selected model", async (t) => {
  const mock = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ audios: ["audio"] }),
  );
  const say = (language) =>
    post(
      "/api/speak",
      JSON.stringify({
        language,
        translated: true,
        text: "दोन प्रती",
        model: "ignored",
      }),
    );
  assert.equal((await say("xx-IN")).status, 422);
  assert.equal((await say("mr-IN")).status, 200);
  const body = JSON.parse(mock.mock.calls[0].arguments[1].body);
  assert.equal(body.model, "bulbul:v3");
  assert.equal(body.language_code, "mr-IN");
  assert.equal(mock.mock.callCount(), 1);
});
test("release URLs load the desk, styling and relative dependencies together", async () => {
  const get = (path) => service.fetch(new Request("https://local" + path));
  for (const [path, main] of [
    ["/desk", "app"],
    ["/", "landing"],
  ]) {
    const html = await (await get(path)).text();
    const prefix = html.match(/src="(\/build\/[a-f0-9]{16}\/)/)?.[1];
    assert.ok(prefix);
    assert.ok(
      html.includes(prefix + (main === "app" ? "desk" : "landing") + ".css"),
    );
    const root = await get(prefix + main + ".mjs");
    assert.equal(root.status, 200);
    const js = await root.text();
    for (const [, file] of js.matchAll(/from "\.\/([a-z]+\.mjs)"/g)) {
      const res = await get(prefix + file);
      assert.equal(res.status, 200);
      assert.match(res.headers.get("Content-Type"), /javascript/);
    }
  }
});

test("public demo page uses first-party video and English captions", async () => {
  const demo = await service.fetch(new Request("https://local/demo"));
  assert.equal(demo.status, 200);
  assert.match(demo.headers.get("content-security-policy"), /media-src 'self'/);
  const html = await demo.text();
  assert.match(html, /src="\/PrintReady-Demo.mp4"/);
  assert.match(html, /src="\/captions.vtt"/);
  assert.match(html, /href="\/desk"/);
});
