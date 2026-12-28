// Runs the labelled orders through Prism and every quote wording through
// Translate with real requests. Spends a little credit and never runs in CI.
// Prints no keys, model or voice IDs, or upstream error details.
import { readFileSync } from "node:fs";
import worker from "../worker/index.js";

const env = {
  ...process.env,
  // Some hosts add the real key at the network edge and need a placeholder.
  SARVAM_API_KEY: process.env.SARVAM_API_KEY || "added-by-network",
};
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
let requests = 0;
async function call(route, body) {
  for (let attempt = 1; ; attempt++) {
    const r = await worker.fetch(
      new Request("http://localhost/api/" + route, {
        method: "POST",
        headers: {
          "X-PrintReady": "1",
          Host: "localhost",
          // This local script is not a visitor, so skip the per-visitor limit.
          "X-PrintReady-Client": "verify-" + ++requests,
        },
        body: JSON.stringify(body),
      }),
      env,
      { local: true },
    );
    const data = await r.json();
    if (r.ok) return data;
    if (attempt === 4 || !data.error.includes("429")) throw Error(data.error);
    await wait(5000 * attempt);
  }
}

const orders = JSON.parse(
  readFileSync(new URL("../tests/fixtures/prism-orders.json", import.meta.url)),
);
const current = {
  order: [1, 2, 3, 4, 5],
  colour: [],
  front: [],
  rotate: [],
  copies: 1,
  duplex: false,
  binding: "none",
};
const totals = {};
let failed = 0;
for (const { name, set, text, plan, flag } of orders) {
  totals[set] ??= { correct: 0, questioned: 0, wrong: 0, caught: 0, extra: 0 };
  const total = totals[set];
  try {
    const proposed = { ...current, ...plan };
    const { scores } = await call("check", { text, current, proposed });
    // The desk asks the operator about every score below 0.8.
    const flags = Object.keys(scores).filter((id) => scores[id] < 0.8);
    if (flag) {
      total.wrong++;
      if (flags.includes(flag)) total.caught++;
    } else {
      total.correct++;
      if (flags.length) total.questioned++;
    }
    total.extra += flags.filter((id) => id !== flag).length;
    const expected = flag ? flags.includes(flag) : !flags.length;
    console.log(
      `${expected ? "as expected" : "UNEXPECTED "}  ${name}: ` +
        (flags.join(", ") || "no questions"),
    );
  } catch (e) {
    failed++;
    console.log(`FAILED       ${name}: ${e.message}`);
  }
}
console.table(totals);

for (const language of ["hi-IN", "mr-IN"])
  for (const [binding, duplex, blank] of [
    ["spiral", true, true],
    ["none", false, false],
    ["staple", true, false],
  ])
    try {
      const { text } = await call("translate", {
        language,
        binding,
        duplex,
        blank,
      });
      console.log(`${language}, ${binding}: ${text}`);
    } catch (e) {
      failed++;
      console.log(`FAILED       ${language}, ${binding}: ${e.message}`);
    }
process.exitCode = failed ? 1 : 0;
