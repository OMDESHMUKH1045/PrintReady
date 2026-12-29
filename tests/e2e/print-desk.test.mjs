// Drives the real app in Chromium. Sarvam responses are mocked, so no key,
// credits or internet access are needed.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { makePDF } from "../../src/core.mjs";

const root = fileURLToPath(new URL("../..", import.meta.url));
const fixture = (name) => root + "tests/fixtures/" + name;
const port = 8799;
const url = `http://127.0.0.1:${port}`;
let server, browser;

before(async () => {
  // An explicit environment keeps a developer's real key out of the tests.
  server = spawn(
    process.execPath,
    ["scripts/local.mjs", "--port", String(port)],
    { cwd: root, env: { PATH: process.env.PATH }, stdio: "pipe" },
  );
  await once(server.stdout, "data");
  browser = await chromium.launch({
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  });
});
after(async () => {
  await browser?.close();
  server?.kill();
});

async function desk(t, prepare) {
  const page = await browser.newPage({ acceptDownloads: true });
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(m.text());
  });
  page.on("dialog", (d) => d.accept());
  t.after(() => page.close());
  await prepare?.(page);
  await page.goto(url + "/desk");
  await page.locator("#tiles").waitFor();
  return { page, problems };
}
const idle = (page) => page.locator("#busy").waitFor({ state: "hidden" });
async function importFiles(page, files) {
  await page.locator("#files").setInputFiles(files);
  await idle(page);
}
const press = (page, name) =>
  page.getByRole("button", { name, exact: true }).click();
async function download(page, name) {
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    press(page, name),
  ]);
  return { name: file.suggestedFilename(), path: await file.path() };
}
// Share of dark pixels in each thumbnail. A page that failed to decode is 0.
const darkness = (page) =>
  page.locator(".thumb canvas").evaluateAll((list) =>
    list.map((c) => {
      const { data } = c.getContext("2d").getImageData(0, 0, c.width, c.height);
      let dark = 0;
      for (let i = 0; i < data.length; i += 4) if (data[i] < 200) dark++;
      return dark / (data.length / 4);
    }),
  );
async function photo(page, colour = "#112f36") {
  const base64 = await page.evaluate((fill) => {
    const c = document.createElement("canvas");
    c.width = 60;
    c.height = 85;
    const g = c.getContext("2d");
    g.fillStyle = fill;
    g.fillRect(0, 0, 60, 85);
    return c.toDataURL("image/jpeg").split(",")[1];
  }, colour);
  return Buffer.from(base64, "base64");
}
const pdfOf = async (jpeg, count) =>
  Buffer.from(
    await makePDF(
      Array(count).fill({ width: 60, height: 85, data: jpeg }),
    ).arrayBuffer(),
  );

test("sample order: apply, remove duplicate, export PDF and ticket", async (t) => {
  const { page, problems } = await desk(t);
  await press(page, "Apply order");
  await press(page, "Apply these changes");
  assert.equal(await page.textContent("#total"), "₹126");

  await press(page, "1 possible duplicate");
  await press(page, "Remove page 6");
  assert.equal(await page.textContent("#total"), "₹122");
  assert.equal(
    await page.textContent("#units"),
    "6 sheets · 2 blank sides · 2 copies",
  );

  await page.locator("#review").click();
  const ticket = await download(page, "Save job ticket (.txt)");
  assert.equal(ticket.name, "PrintReady-ticket.txt");
  const text = await readFile(ticket.path, "utf8");
  assert.match(text, /2 × double-sided, long edge · spiral binding/);
  assert.match(text, /6 sheets total · 4 colour · 6 B&W · 2 blank sides/);
  assert.match(text, /Total ₹122/);
  assert.match(text, /6 · Blank$/);

  const pdf = await download(page, "Download print PDF");
  assert.equal(pdf.name, "PrintReady-A4.pdf");
  const bytes = await readFile(pdf.path);
  assert.match(bytes.toString("latin1"), /\/Type \/Pages \/Count 6 /);
  await idle(page);

  // Reading our own export back proves that PDF.js accepts it.
  await importFiles(page, {
    name: "round-trip.pdf",
    mimeType: "application/pdf",
    buffer: bytes,
  });
  const dark = await darkness(page);
  assert.equal(dark.length, 6);
  dark.slice(0, 5).forEach((d) => assert.ok(d > 0.01));
  assert.equal(dark[5], 0);
  assert.deepEqual(problems, []);
});

test("scanned PDFs with JPEG 2000 and JBIG2 images are not blank", async (t) => {
  const { page, problems } = await desk(t);
  await importFiles(page, [
    fixture("scan-jpeg2000.pdf"),
    fixture("scan-jbig2.pdf"),
  ]);
  const [jpeg2000, jbig2] = await darkness(page);
  assert.ok(jpeg2000 > 0.4 && jpeg2000 < 0.7, String(jpeg2000));
  assert.ok(jbig2 > 0.2 && jbig2 < 0.4, String(jbig2));
  assert.deepEqual(problems, []);
});

test("mixed files import together, then rotate, reorder and undo", async (t) => {
  const { page } = await desk(t);
  const jpeg = await photo(page);
  await importFiles(page, [
    {
      name: "a.pdf",
      mimeType: "application/pdf",
      buffer: await pdfOf(jpeg, 2),
    },
    { name: "b.jpg", mimeType: "image/jpeg", buffer: jpeg },
  ]);
  const names = () => page.locator(".file").allTextContents();
  assert.deepEqual(await names(), ["a.pdf", "a.pdf", "b.jpg"]);

  await page.locator(".thumb").nth(2).click();
  await page.locator("#body select").selectOption("0");
  assert.deepEqual(await names(), ["b.jpg", "a.pdf", "a.pdf"]);

  await page.locator(".thumb").first().click();
  await press(page, "Rotate 90°");
  await press(page, "Close");
  await page.locator("#review").click();
  await press(page, "Keep both");
  assert.match(await page.textContent(".receipt"), /b\.jpg p1 · 90°/);
  await press(page, "Close");

  await press(page, "Undo"); // Undo the decision to keep the duplicate.
  await press(page, "Undo");
  await press(page, "Undo");
  assert.deepEqual(await names(), ["a.pdf", "a.pdf", "b.jpg"]);
});

test("rejected files explain why and leave the job unchanged", async (t) => {
  const { page } = await desk(t);
  const jpeg = await photo(page);
  const file = (name, buffer) => ({
    name,
    mimeType: "application/octet-stream",
    buffer,
  });
  await importFiles(page, file("keep.jpg", jpeg));
  for (const [bad, reason] of [
    [
      file("broken.pdf", Buffer.from("not a pdf")),
      /Could not read broken\.pdf/,
    ],
    [file("notes.docx", Buffer.from("x")), /Unsupported format/],
    [file("long.pdf", await pdfOf(jpeg, 30)), /up to 30 pages/],
    [file("huge.jpg", Buffer.alloc(25e6 + 1)), /25 MB or less/],
  ]) {
    await importFiles(page, bad);
    assert.match(await page.textContent("#notice"), reason);
    assert.equal(await page.locator(".tile").count(), 1);
  }
});

test("quick commands cover presets and reject free-form text", async (t) => {
  const { page } = await desk(t);
  const apply = async (text) => {
    await page.locator("#instruction").fill(text);
    await press(page, "Apply order");
    await idle(page);
  };
  await apply("Remove page 6, all B&W, single-sided, 3 copies, staple");
  await press(page, "Apply these changes");
  // 5 pages × 3 copies × ₹2, plus 3 staples at ₹5.
  assert.equal(await page.textContent("#total"), "₹45");

  // The last count used to win silently.
  await apply("2 copies, staple, 4 copies");
  await page.getByText("How many copies?").waitFor();
  await press(page, "Edit");
  assert.equal(
    await page.locator("#instruction").inputValue(),
    "2 copies, staple, 4 copies",
  );
  assert.equal(await page.textContent("#total"), "₹45");

  await apply("please make it look nice");
  assert.match(await page.textContent("#notice"), /Unknown quick command/);
  await apply("first 9 pages colour");
  assert.match(await page.textContent("#notice"), /number of colour pages/);
  assert.equal(await page.textContent("#total"), "₹45");
});

test("edited rates update the estimate", async (t) => {
  const { page } = await desk(t);
  assert.equal(await page.getByText("Edit rates").count(), 0);
  await press(page, "Shop settings");
  await page.getByLabel("Shop name").fill("Campus Prints");
  await press(page, "← Back to desk");
  await press(page, "Keep editing");
  await page.getByLabel("B&W per printed side").fill("1.5");
  await press(page, "Save changes");
  // Four colour sides, eight mono sides and two spiral bindings.
  assert.equal(await page.textContent("#total"), "₹122");
  await page.reload();
  await page.locator("#tiles").waitFor();
  assert.equal(await page.textContent("#total"), "₹122");
  assert.equal(await page.textContent("#shopName"), "Campus Prints");
  await page.emulateMedia({ media: "print" });
  assert.ok(await page.locator("#slip").isVisible());
  assert.ok(await page.locator(".left").isHidden());
});

test("Sarvam mode shares no filenames and applies nothing without approval", async (t) => {
  const sent = [];
  const plan = {
    order: [1, 2, 3, 4, 5],
    colour: [1, 2],
    front: [5],
    rotate: [],
    copies: 2,
    duplex: true,
    binding: "spiral",
    questions: [],
  };
  let answer = plan;
  const { page } = await desk(t, async (page) => {
    await page.route("**/api/status", (r) =>
      r.fulfill({ json: { ready: true } }),
    );
    await page.route("**/api/plan", (r) => {
      sent.push(r.request().postDataJSON());
      return r.fulfill({ json: answer });
    });
  });
  await page.getByText("Sarvam mode").waitFor();
  await page.locator("#instruction").fill("Pehle do pages colour mein");

  await press(page, "Apply order");
  await idle(page);
  assert.match(await page.textContent("#body"), /Will remove Scan\.jpg p1/);
  assert.equal(await page.locator(".tile").count(), 6);
  await press(page, "Close");
  assert.equal(await page.locator(".tile").count(), 6);

  assert.deepEqual(Object.keys(sent[0]).sort(), [
    "current",
    "language",
    "pages",
    "text",
  ]);
  assert.deepEqual(sent[0].pages[4], { id: 5, file: 2, sourcePage: 1 });
  assert.doesNotMatch(JSON.stringify(sent), /\.(pdf|png|jpg)/);

  // The whole request is interpreted first. A correction is not a contradiction.
  const before = sent.length;
  for (const text of [
    "Print 2 copies, actually 4 copies",
    "The first few pages (1-2) in colour",
    "2 sets of 3 copies each",
  ]) {
    await page.locator("#instruction").fill(text);
    await press(page, "Apply order");
    await idle(page);
    await page.getByText("Confirm changes").waitFor();
    await press(page, "Close");
    assert.equal(sent.at(-1).text, text);
  }
  assert.equal(sent.length, before + 3);
  await page.locator("#instruction").fill("Pehle do pages colour mein");

  // An unclear order returns a question instead of a guess.
  answer = { ...plan, questions: ["Which pages need colour?"] };
  await press(page, "Apply order");
  await idle(page);
  assert.equal(await page.textContent("#notice"), "Which pages need colour?");

  // A reply that refers to pages outside the job is refused.
  answer = { ...plan, order: [1, 99] };
  await press(page, "Apply order");
  await idle(page);
  assert.match(await page.textContent("#notice"), /Invalid settings/);
  assert.equal(await page.locator(".tile").count(), 6);
});

// One second of silence: a mono 16-bit WAV at the given sample rate.
function silence(rate) {
  const b = Buffer.alloc(44 + rate * 2);
  b.write("RIFF", 0);
  b.writeUInt32LE(b.length - 8, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(rate * 2, 40);
  return b;
}

test("voice notes are sent as 16 kHz mono WAV and estimates can be spoken", async (t) => {
  const clips = [];
  const spoken = [];
  const { page, problems } = await desk(t, async (page) => {
    await page.route("**/api/status", (r) =>
      r.fulfill({ json: { ready: true } }),
    );
    await page.route("**/api/listen", (r) => {
      clips.push(r.request().postDataBuffer());
      return r.fulfill({ json: { text: "do copies " + clips.length } });
    });
    await page.route("**/api/speak", (r) => {
      spoken.push(r.request().postDataJSON());
      return r.fulfill({ json: { audio: silence(8000).toString("base64") } });
    });
  });
  await page.getByText("Sarvam mode").waitFor();
  const transcript = (text) =>
    page.waitForFunction(
      (t) => document.getElementById("instruction").value === t,
      text,
    );

  await page.locator("#audio").setInputFiles({
    name: "note.wav",
    mimeType: "audio/wav",
    buffer: silence(44100),
  });
  await transcript("do copies 1");

  await press(page, "Record");
  await page.waitForTimeout(500);
  await press(page, "Stop");
  await transcript("do copies 2");

  for (const clip of clips) {
    assert.equal(clip.toString("latin1", 0, 4), "RIFF");
    assert.equal(clip.readUInt16LE(22), 1);
    assert.equal(clip.readUInt32LE(24), 16000);
  }

  await page.locator("#review").click();
  await press(page, "Keep both");
  await page.getByLabel("Spoken estimate").selectOption("mr-IN");
  await press(page, "Read estimate aloud");
  await page.locator("#body audio").waitFor();
  await page.waitForFunction(
    () => document.querySelector("#body audio").duration === 1,
  );
  assert.equal(spoken[0].language, "mr-IN");
  assert.match(spoken[0].text, /अंदाजे खर्च \d+ रुपये/);
  assert.deepEqual(problems, []);
});

test("a protected demo asks for its access code and sends it only as a header", async (t) => {
  const codes = [];
  const { page } = await desk(t, async (page) => {
    await page.route("**/api/status", (r) =>
      r.fulfill({ json: { ready: false, locked: true } }),
    );
    await page.route("**/api/plan", (r) => {
      codes.push(r.request().headers()["x-printready-code"]);
      assert.doesNotMatch(r.request().postData(), /a-test-code/);
      return r.fulfill({ status: 403, json: { error: "Not correct." } });
    });
  });
  // Without the code, quick commands still work.
  await press(page, "Apply order");
  await press(page, "Apply these changes");
  assert.equal(await page.textContent("#total"), "₹126");

  await press(page, "Quick commands");
  await page.getByLabel("Demo access code").fill("a-test-code ₹");
  await press(page, "Use access code");
  assert.equal(await page.textContent("#mode"), "Sarvam mode");
  await press(page, "Apply order");
  await idle(page);
  assert.deepEqual(codes, [encodeURIComponent("a-test-code ₹")]);
  assert.equal(await page.textContent("#notice"), "Not correct.");
});

test("landing page carries a confirmed sample through export and into the desk", async (t) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  t.after(() => page.close());
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(url);
  assert.equal(
    await page.evaluate(() => document.body.scrollWidth <= innerWidth),
    true,
  );
  await press(page, "Keep both");
  assert.equal(await page.textContent("#ticket .cost"), "₹126");
  await press(page, "Undo");
  await press(page, "Remove page 6");
  assert.equal(await page.textContent("#ticket .cost"), "₹122");
  await press(page, "मराठी");
  assert.match(await page.textContent("#phrase"), /दोन प्रती/);
  const ticket = await download(page, "Save job ticket ↓");
  assert.match(await readFile(ticket.path, "utf8"), /Total ₹122/);
  const pdf = await download(page, "Download A4 PDF ↓");
  assert.match(
    (await readFile(pdf.path)).toString("latin1"),
    /\/Type \/Pages \/Count 6 /,
  );
  await page.locator("nav .desk").click();
  await page.locator("#tiles").waitFor();
  assert.equal(await page.textContent("#total"), "₹122");
  assert.deepEqual(errors, []);
});

test("mobile checkout compares prices, resumes review and honours the landing decision", async (t) => {
  const { page, problems } = await desk(t);
  await page.setViewportSize({ width: 360, height: 720 });
  await page.emulateMedia({ colorScheme: "dark" });
  assert.equal(
    await page.locator(".hero h1").evaluate((n) => getComputedStyle(n).color),
    "rgb(255, 255, 255)",
  );
  await page.locator("#dockReview").click();
  assert.match(await page.textContent("#body"), /₹126.*₹122/);
  await press(page, "Remove page 6");
  assert.equal(await page.textContent("#title"), "Review order");
  assert.equal(
    await page.locator("dialog").evaluate((n) => getComputedStyle(n).color),
    "rgb(245, 250, 248)",
  );
  assert.match(await page.textContent(".summary"), /₹122/);
  await press(page, "Close");
  await press(page, "Undo");
  assert.equal(await page.textContent("#total"), "₹126");
  await page.goto(url + "/desk?sample=keep");
  await page.locator("#dockReview").click();
  assert.equal(await page.textContent("#title"), "Review order");
  assert.match(await page.textContent(".summary"), /₹126/);
  assert.deepEqual(problems, []);
});

test("optional checks flag an order, price an ink change and translate the quote", async (t) => {
  const sent = [];
  const { page, problems } = await desk(t, async (page) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.emulateMedia({ colorScheme: "dark" });
    const responses = {
      status: { ready: true },
      plan: {
        order: [1, 2, 3, 4, 5, 6],
        colour: [1, 2],
        front: [],
        rotate: [],
        binding: "spiral",
        duplex: true,
        copies: 2,
        questions: [],
      },
      ink: { scores: { colour: 0.05 } },
      check: {
        scores: {
          pages: 0.92,
          copies: 0.6,
          ink: 0.91,
          duplex: 1,
          front: 0.79,
          binding: 0.8,
        },
      },
      translate: { text: "दोन्ही बाजूंनी छापा." },
    };
    await page.route("**/api/*", (r) => {
      const key = r.request().url().split("/").pop();
      if (key !== "status") sent.push([key, r.request().postDataJSON()]);
      return r.fulfill({ json: responses[key] });
    });
  });
  await page.getByText("Sarvam mode").waitFor();
  await press(page, "Apply order");
  await press(page, "Double-check with Prism");
  await page.getByText("How many copies did the customer request?").waitFor();
  // Only scores below 0.8 become questions.
  assert.deepEqual(await page.locator(".advice p").allTextContents(), [
    "How many copies did the customer request?",
    "Which pages should start on a fresh sheet?",
  ]);
  assert.equal(sent[1][1].proposed.copies, 2);
  await press(page, "Apply these changes");
  await page.locator(".thumb").first().click();
  await press(page, "Ink Saver · Clef");
  assert.deepEqual(
    sent.map(([key]) => key),
    ["plan", "check"],
  );
  await press(page, "Send preview to Clef");
  await page.getByText(/Save ₹16/).waitFor();
  assert.deepEqual(Object.keys(sent[2][1]).sort(), ["consent", "image"]);
  assert.match(sent[2][1].image, /^data:image\/jpeg;base64,\/9j\//);
  assert.equal(await page.textContent("#total"), "₹126");
  await press(page, "Apply B&W to page 1");
  assert.equal(await page.textContent("#total"), "₹110");
  await page.locator("#undo").click();
  assert.equal(await page.textContent("#total"), "₹126");
  await page.locator("#dockReview").click();
  await press(page, "Remove page 6");
  const lang = page.getByLabel("Spoken estimate");
  await lang.selectOption("mr-IN");
  await press(page, "Translate quote");
  const file = await download(page, "Save translated quote (.txt)");
  // Prices and counts come from the local estimate, never from the translation.
  assert.equal(
    await readFile(file.path, "utf8"),
    [
      "अंदाजित किंमत · ₹122",
      "प्रती · 2",
      "एकूण कागद · 6",
      "रंगीत पाने · 4",
      "कृष्णधवल पाने · 6",
      "",
      "दोन्ही बाजूंनी छापा.",
    ].join("\n"),
  );
  assert.deepEqual(sent[3][1], {
    language: "mr-IN",
    binding: "spiral",
    duplex: true,
    blank: true,
  });
  await lang.selectOption("hi-IN");
  assert.equal(await page.locator("[lang=mr-IN]").count(), 0);
  assert.deepEqual(problems, []);
});

test("mobile decisions stay local until approval, with optional Prism and undo", async (t) => {
  const requests = [];
  const { page, problems } = await desk(t, async (p) => {
    await p.setViewportSize({ width: 320, height: 640 });
    await p.emulateMedia({ colorScheme: "dark" });
    await p.route("**/api/*", (r) => {
      const route = r.request().url().split("/").pop();
      if (route === "status") return r.fulfill({ json: { ready: true } });
      const data = r.request().postDataJSON();
      requests.push([route, data]);
      return r.fulfill({
        json:
          route === "plan"
            ? {
                ...data.current,
                duplex: false,
                binding: "staple",
                needs: ["colour", "copies"],
              }
            : {
                scores: {
                  copies: 0.4,
                  ink: 1,
                  front: 1,
                  pages: 1,
                  binding: 1,
                  duplex: 1,
                },
              },
      });
    });
  });
  await page.getByText("Sarvam mode").waitFor();
  await page
    .locator("#instruction")
    .fill("2 copies, 4 sets total, some pages in colour, single-sided, staple");
  await press(page, "Apply order");
  await page.locator('[data-field="copies"]').waitFor();
  assert.equal(
    await page
      .locator(".editOrder")
      .evaluate((b) => getComputedStyle(b).whiteSpace),
    "nowrap",
  );
  await page.locator(".decision input").fill("100");
  assert.ok(await page.locator(".decisionActions .primary").isDisabled());
  await press(page, "4");
  await press(page, "Continue");
  await press(page, "Back");
  assert.equal(await page.locator(".decision input").inputValue(), "4");
  await page.locator(".decision input").fill("३");
  await press(page, "Continue");
  await press(page, "2");
  await press(page, "5");
  await press(page, "Review order");
  assert.equal(await page.textContent("#total"), "₹126");
  assert.equal(requests.length, 1);
  await press(page, "Change answer");
  assert.equal(
    await page.locator(".decision .selection").textContent(),
    "2, 5",
  );
  await press(page.locator(".decision"), "None");
  await press(page, "Review order");
  await press(page, "Double-check with Prism");
  await page.getByText("How many copies did the customer request?").waitFor();
  assert.equal(requests.length, 2);
  assert.equal(requests[1][0], "check");
  assert.deepEqual(requests[1][1].confirmed, ["copies", "colour"]);
  assert.deepEqual(requests[1][1].proposed.colour, []);
  assert.equal(requests[1][1].proposed.copies, 3);
  await press(page, "Apply these changes");
  assert.equal(await page.textContent("#total"), "₹51");
  await press(page, "Undo");
  assert.equal(await page.textContent("#total"), "₹126");
  assert.deepEqual(problems, []);
});

test("offline examples and decision cards work across all customer languages at phone width", async (t) => {
  const { languages, htmlLanguage } = await import("../../src/languages.mjs");
  const { page, problems } = await desk(t, async (p) =>
    p.setViewportSize({ width: 360, height: 740 }),
  );
  for (const [code, l] of Object.entries(languages)) {
    await page.locator("#customerLanguage").selectOption(code);
    await press(page, "Examples");
    await press(page, l.unclear);
    await press(page, "Apply order");
    const card = page.locator(".decision");
    await card.waitFor();
    assert.equal(await card.getAttribute("lang"), htmlLanguage(code));
    assert.equal(await card.locator("h3").textContent(), l.questions.colour);
    assert.ok(
      await page
        .locator("#modal")
        .evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
    );
    await press(page, "1");
    await press(page, l.review);
    await press(page, "Close");
    assert.equal(await page.textContent("#total"), "₹126");
    await press(page, "Examples");
    await press(page, l.sample);
    await press(page, "Apply order");
    await press(page, "Apply these changes");
    assert.equal(await page.textContent("#total"), "₹126");
  }
  assert.deepEqual(problems, []);
});

test("Tamil quote uses local figures, native labels and no wrong-language audio", async (t) => {
  const { page, problems } = await desk(t, async (p) => {
    await p.route("**/api/status", (r) => r.fulfill({ json: { ready: true } }));
    await p.route("**/api/translate", (r) =>
      r.fulfill({ json: { text: "இருபுறமும் அச்சிடவும்." } }),
    );
  });
  await page.getByText("Sarvam mode").waitFor();
  await page.locator("#customerLanguage").selectOption("ta-IN");
  await page.locator("#review").click();
  await press(page, "Remove page 6");
  assert.equal(await page.getByLabel("Spoken estimate").inputValue(), "ta-IN");
  assert.ok(await page.getByText("Read estimate aloud").isHidden());
  await press(page, "Translate quote");
  const file = await download(page, "Save translated quote (.txt)");
  assert.match(
    await readFile(file.path, "utf8"),
    /^மதிப்பிடப்பட்ட மொத்தம் · ₹122\nபிரதிகள் · 2/,
  );
  assert.deepEqual(problems, []);
});

test("Dictate offers a choice and never applies a cleaned order automatically", async (t) => {
  const { page, problems } = await desk(t, async (page) => {
    await page.route("**/api/status", (r) =>
      r.fulfill({ json: { ready: true } }),
    );
    await page.route("**/api/dictate", (r) =>
      r.fulfill({ json: { text: "um three copies", clean: "3 copies" } }),
    );
  });
  await page.getByText("Sarvam mode").waitFor();
  await page.locator("#voiceMode").selectOption("dictate");
  await page.locator("#audio").setInputFiles({
    name: "note.wav",
    mimeType: "audio/wav",
    buffer: silence(44100),
  });
  await page.getByText("um three copies").waitFor();
  await press(page, "Use cleaned order");
  assert.equal(await page.inputValue("#instruction"), "3 copies");
  assert.equal(await page.inputValue("#copies"), "2");
  assert.equal(await page.textContent("#total"), "₹126");
  assert.deepEqual(problems, []);
});
test("small screens can compare a proposal before committing it", async (t) => {
  const { page, problems } = await desk(t);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.locator("#instruction").fill("Remove page 6");
  await press(page, "Apply order");
  await page.locator(".compare").waitFor();
  assert.match(await page.textContent(".difference"), /Save ₹4/);
  assert.equal(await page.textContent("#total"), "₹126");
  assert.ok(
    await page
      .locator(".editOrder")
      .evaluate((b) => b.scrollWidth <= b.clientWidth),
  );
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await press(page, "Apply these changes");
  assert.equal(await page.textContent("#total"), "₹122");
  assert.deepEqual(problems, []);
});
test("a photographed order stays local until consent, then waits for review", async (t) => {
  let requests = 0;
  const { page, problems } = await desk(t, async (p) => {
    await p.route("**/api/status", (r) => r.fulfill({ json: { ready: true } }));
    await p.route("**/api/slip", (r) => {
      requests++;
      return r.fulfill({ json: { text: "3 copies" } });
    });
  });
  await page.getByText("Sarvam mode").waitFor();
  const image = await page.locator("#instruction").screenshot();
  const upload = () =>
    page.locator("#slipFile").setInputFiles({
      name: "private.png",
      mimeType: "image/png",
      buffer: image,
    });
  await upload();
  await page.getByText("Read a print order").waitFor();
  await press(page, "Close");
  assert.equal(requests, 0);
  await upload();
  await press(page, "Send slip to Document AI");
  await press(page, "Use these instructions");
  assert.equal(requests, 1);
  assert.equal(await page.inputValue("#instruction"), "3 copies");
  assert.equal(await page.inputValue("#copies"), "2");
  assert.equal(await page.textContent("#total"), "₹126");
  assert.deepEqual(problems, []);
});
