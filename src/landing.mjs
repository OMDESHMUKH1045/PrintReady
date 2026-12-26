import { quote } from "./core.mjs";
import {
  samplePages,
  defaultRates,
  money,
  show,
  downloadPDF,
  save,
  jobTicket,
} from "./print.mjs";
const id = (x) => document.getElementById(x);
const rates = defaultRates();
const pages = samplePages().map((p, i) => ({ ...p, colour: i < 2 }));
let plan;
for (const [name, i] of [
  ["a", 2],
  ["b", 5],
  ["first", 0],
  ["second", 1],
])
  id(name).src = show(pages[i], 440).toDataURL("image/jpeg", 0.88);
function status(remove) {
  const done = remove !== null;
  plan = {
    pages: remove ? pages.slice(0, -1) : pages,
    copies: 2,
    duplex: true,
    binding: "spiral",
  };
  const sum = money(quote(plan, rates).sum),
    count = plan.pages.length;
  for (const link of document.querySelectorAll(".desk"))
    link.href = done ? "/desk?sample=" + (remove ? "remove" : "keep") : "/desk";

  document.querySelectorAll(".cost").forEach((el) => (el.textContent = sum));
  id("question").textContent = done ? "Ready to print." : "One scan too many?";
  id("result").textContent = remove
    ? `Page 6 removed. You saved ${money(rates.mono * plan.copies)} across two copies.`
    : done
      ? `Both pages kept. The price stays at ${sum}.`
      : "Page 6 matches page 3. Did the customer want both?";
  id("qty").textContent = count + " pages per copy";
  id("description").textContent =
    count +
    " pages per copy · " +
    sum +
    " for two spiral-bound sets. The PDF contains one set." +
    (remove ? " The last side is blank for duplex printing." : "");
  id("before").hidden = id("pair").hidden = done;
  id("after").hidden = id("ticket").hidden = !done;
  id("note").textContent =
    "Set your printer to A4, two copies and double-sided.";
}
status(null);
for (const [btn, val] of [
  ["remove", true],
  ["keep", false],
  ["undo", null],
])
  id(btn).onclick = () => {
    status(val);
    id(val === null ? "remove" : "undo").focus({ preventScroll: true });
    id("sample").scrollIntoView();
  };
id("txt").onclick = () =>
  save(
    new Blob([jobTicket(plan, rates)], { type: "text/plain" }),
    "PrintReady-ticket.txt",
  );
id("pdf").onclick = async () => {
  id("pdf").disabled = true;
  id("note").textContent = "Preparing one A4 set…";
  try {
    await downloadPDF(plan);
    id("note").textContent =
      "PDF prepared. Print two copies, double-sided, keeping blank pages.";
  } catch (e) {
    console.error(e);
    id("note").textContent =
      "Could not create the PDF. Try opening the file in Chrome.";
  } finally {
    id("pdf").disabled = false;
  }
};
const examples = [
  [
    "Do copies, dono side, spiral binding.",
    "hi-IN",
    "दो कॉपीज़, दोनों साइड, स्पाइरल बाइंडिंग।",
  ],
  ["दो प्रतियाँ, दोनों तरफ़ छपाई और स्पाइरल बाइंडिंग।", "hi-IN"],
  ["दोन प्रती, दोन्ही बाजूंनी छपाई आणि स्पायरल बाइंडिंग.", "mr-IN"],
  ["Two copies, double-sided, with spiral binding.", "en-IN"],
];
let selected = 0,
  speaking;
function stopVoice() {
  if (speaking) {
    speaking = null;
    speechSynthesis.cancel();
  }
  id("listen").textContent = "▶";
  id("listen").setAttribute("aria-label", "Read example aloud");
  id("voice").textContent = "Listen with your device voice";
}
const tabs = [...document.querySelectorAll(".tabs button")];
tabs.forEach(
  (tab, i) =>
    (tab.onclick = () => {
      stopVoice();
      selected = i;
      tabs.forEach((t) => t.setAttribute("aria-pressed", t === tab));
      id("phrase").textContent = "“" + examples[i][0] + "”";
      id("phrase").lang = i ? examples[i][1] : "hi-Latn";
    }),
);
tabs[0].click();
if (!window.speechSynthesis) id("audio").hidden = true;
id("listen").onclick = () => {
  if (speaking) return stopVoice();
  const [text, lang, reading] = examples[selected],
    u = new SpeechSynthesisUtterance(reading || text);
  u.lang = lang;
  speaking = u;
  id("listen").textContent = "■";
  id("listen").setAttribute("aria-label", "Stop reading");
  id("voice").textContent = "Playing on this device";
  u.onend = () => {
    if (speaking === u) stopVoice();
  };
  u.onerror = () => {
    if (speaking === u) {
      stopVoice();
      id("voice").textContent =
        "No voice available here. Try another language.";
    }
  };
  speechSynthesis.speak(u);
};

window.addEventListener("pagehide", stopVoice);
