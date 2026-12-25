// Makes three small real Sarvam requests through the built server and spends a
// little credit. Never runs in CI. Prints results without keys, model or voice
// IDs, or upstream error details.
import { readFileSync } from "node:fs";
import worker from "../worker/index.js";
import { apply, fresh, quote, spokenQuote } from "../src/core.mjs";

const env = {
  ...process.env,
  // Some hosts add the real key at the network edge and need a placeholder.
  SARVAM_API_KEY: process.env.SARVAM_API_KEY || "added-by-network",
};
async function call(route, body) {
  const started = performance.now();
  const r = await worker.fetch(
    new Request("http://localhost/api/" + route, {
      method: "POST",
      headers: { "X-PrintReady": "1", Host: "localhost" },
      body,
    }),
    env,
    { local: true },
  );
  const data = await r.json();
  if (!r.ok) throw Error(`${r.status} ${data.error}`);
  return {
    ...data,
    seconds: ((performance.now() - started) / 1000).toFixed(1),
  };
}
let failed = 0;
async function check(name, run) {
  try {
    console.log(`PASS  ${name}: ${await run()}`);
  } catch (e) {
    failed++;
    console.log(`FAIL  ${name}: ${e.message}`);
  }
}
const expect = (ok, message) => {
  if (!ok) throw Error(message);
};

const job = {
  ...fresh(),
  pages: [1, 2, 3, 4, 5].map((id) => ({ id, rotation: 0 })),
};
const current = {
  order: [1, 2, 3, 4, 5],
  colour: [],
  front: [],
  rotate: [],
  copies: 1,
  duplex: false,
  binding: "none",
  questions: [],
};
const pages = job.pages.map(({ id }) => ({ id, file: 1, sourcePage: id }));
const rates = { mono: 2, colour: 10, none: 0, staple: 5, spiral: 35 };
const orders = {
  "Hinglish order":
    "Bhaiya, pehle do pages colour mein, baaki black and white, double side, do copies aur spiral binding kar dena.",
  "Marathi order":
    "पहिली दोन पानं कलर, बाकी ब्लॅक अँड व्हाइट, दोन कॉपी, दोन्ही बाजू, स्पायरल बाइंडिंग",
};
for (const [name, text] of Object.entries(orders))
  await check(`Sarvam 105B, ${name}`, async () => {
    const { seconds, ...plan } = await call(
      "plan",
      JSON.stringify({ text, current, pages }),
    );
    const next = apply(job, plan);
    const colour = next.pages.filter((p) => p.colour).map((p) => p.id);
    expect(
      String(colour) === "1,2" &&
        next.pages.length === 5 &&
        next.copies === 2 &&
        next.duplex &&
        next.binding === "spiral",
      "plan does not match the order: " + JSON.stringify(plan),
    );
    expect(quote(next, rates).sum === 122, "unexpected total");
    return `correct plan, ₹122, ${seconds} s`;
  });

let voice;
for (const language of ["en-IN", "hi-IN", "mr-IN"])
  await check(`Latest TTS model, ${language}`, async () => {
    const next = { ...job, copies: 2, binding: "spiral" };
    const text = spokenQuote(next, quote(next, rates), language);
    const { audio, seconds } = await call(
      "speak",
      JSON.stringify({ text, language }),
    );
    const wav = Buffer.from(audio, "base64");
    expect(wav.toString("latin1", 0, 4) === "RIFF", "reply is not WAV audio");
    if (language === "hi-IN") voice = wav;
    return `${Math.round(wav.length / 1024)} KB of WAV audio, ${seconds} s`;
  });

const file = process.argv[2];
await check("Saaras v4", async () => {
  const clip = file ? readFileSync(file) : voice;
  expect(clip, "needs speech. Set the TTS values or pass a WAV file");
  const { text, seconds } = await call("listen", clip);
  return `"${text}", ${seconds} s`;
});
process.exitCode = failed ? 1 : 0;
