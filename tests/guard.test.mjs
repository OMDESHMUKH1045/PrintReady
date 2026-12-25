import test from "node:test";
import assert from "node:assert/strict";
import { admit, freshUsage, sameCode } from "../src/guard.mjs";
import service from "../worker/index.js";

const start = Date.UTC(2026, 11, 25, 6);
const visitor = { client: "a", wrong: false, daily: 100 };

test("each visitor gets ten requests a minute", () => {
  const usage = freshUsage();
  for (let i = 0; i < 10; i++) assert.equal(admit(usage, visitor, start), "ok");
  assert.equal(admit(usage, visitor, start + 59_999), "minute");
  assert.equal(admit(usage, { ...visitor, client: "b" }, start), "ok");
  assert.equal(admit(usage, visitor, start + 60_000), "ok");
});

test("the daily cap is shared and resets at midnight in India", () => {
  const usage = freshUsage();
  const use = (client, now, daily = 2) =>
    admit(usage, { client, wrong: false, daily }, now);
  assert.equal(use("a", start), "ok");
  assert.equal(use("b", start), "ok");
  assert.equal(use("c", start), "day");
  // A visitor's own key does not use the cap.
  assert.equal(use("c", start, null), "ok");
  const midnight = Date.UTC(2026, 11, 25, 18, 30);
  assert.equal(use("c", midnight - 1), "day");
  assert.equal(use("c", midnight), "ok");
});

test("repeated wrong codes block even a later correct one", () => {
  const usage = freshUsage();
  for (let i = 0; i < 10; i++)
    assert.equal(admit(usage, { ...visitor, wrong: true }, start), "wrong");
  assert.equal(admit(usage, visitor, start + 1), "guessing");
  assert.equal(usage.used, 0);
  assert.equal(admit(usage, visitor, start + 600_000), "ok");
});

test("codes are compared exactly", async () => {
  assert.equal(await sameCode("abc", "abc"), true);
  assert.equal(await sameCode("abc", "abd"), false);
  assert.equal(await sameCode("abc", "abcd"), false);
});

const env = {
  SARVAM_API_KEY: "server-key",
  PRINTREADY_ACCESS_CODE: "correct-test-code",
};
let client = 0;
function send(headers, settings = env, runtime) {
  return service.fetch(
    new Request("https://demo.example/api/plan", {
      method: "POST",
      headers: {
        "x-printready": "1",
        "x-printready-client": "guard" + ++client,
        ...headers,
      },
      body: JSON.stringify({ text: "two copies" }),
    }),
    settings,
    runtime,
  );
}
function sarvam(t) {
  const keys = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    keys.push(options.headers["api-subscription-key"]);
    return Response.json({ choices: [{ message: { content: "{}" } }] });
  });
  return keys;
}

test("the server key is used only with the access code", async (t) => {
  const keys = sarvam(t);
  assert.equal((await send({})).status, 401);
  assert.equal((await send({ "x-printready-code": "wrong" })).status, 403);
  const open = { SARVAM_API_KEY: "server-key" };
  assert.equal((await send({}, open)).status, 401);
  assert.equal((await send({ "x-printready-code": "x" }, open)).status, 401);
  const weak = { ...env, PRINTREADY_ACCESS_CODE: "short" };
  assert.equal(
    (await send({ "x-printready-code": "short" }, weak)).status,
    401,
  );
  assert.deepEqual(keys, []);

  const good = { "x-printready-code": "correct-test-code" };
  assert.equal((await send(good)).status, 200);
  assert.equal((await send({ "x-sarvam-key": "own-key" })).status, 200);
  assert.deepEqual(keys, ["server-key", "own-key"]);
});

test("local use needs no code, but a tunnel to it does", async (t) => {
  const keys = sarvam(t);
  const local = { local: true };
  const host = { host: "127.0.0.1:8787" };
  assert.equal((await send(host, env, local)).status, 200);
  for (const headers of [
    { host: "demo.example" },
    { ...host, "x-forwarded-for": "203.0.113.5" },
    { ...host, "cf-connecting-ip": "203.0.113.5" },
  ])
    assert.equal((await send(headers, env, local)).status, 401);
  assert.equal((await send(host, env)).status, 401);
  assert.deepEqual(keys, ["server-key"]);
});

test("a zero, invalid or unavailable limit stops spending", async (t) => {
  const keys = sarvam(t);
  const good = { "x-printready-code": "correct-test-code" };
  for (const limit of ["0", "abc", "-5"])
    assert.equal(
      (await send(good, { ...env, PRINTREADY_DAILY_LIMIT: limit })).status,
      429,
    );
  const broken = {
    ...env,
    LIMITER: {
      idFromName: () => 1,
      get: () => ({ fetch: async () => new Response("", { status: 500 }) }),
    },
  };
  assert.equal((await send(good, broken)).status, 503);
  assert.deepEqual(keys, []);
});
