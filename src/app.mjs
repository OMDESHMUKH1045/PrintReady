import {
  canvas,
  fit,
  makePage,
  show,
  save,
  jobTicket,
  downloadPDF,
  samplePages,
  defaultRates,
  money,
} from "./print.mjs";
import {
  fresh,
  layout,
  quote,
  parseRange,
  apply,
  spokenQuote,
} from "./core.mjs";
import { copyNumber, draft, resolve, recordSetting } from "./clarify.mjs";
import { languages, htmlLanguage } from "./languages.mjs";
const $ = (id) => document.getElementById(id),
  box = $("body"),
  modal = $("modal");
const icons = {
  play: "M7 4l12 8-12 8z",
  printer: "M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6zM17 11h1",
  gear: "M3 6h7m4 0h7M3 12h2m4 0h12M3 18h11m4 0h3M10 4v4m-5 2v4m9 2v4",
  new: "M12 4v16M4 12h16",
  reset: "M4 4v6h6M4 10a8 8 0 1 1 1 6",
  mic: "M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0m-7 7v4",
  clip: "M9 12l6-6a3 3 0 0 1 4 4L9 20a5 5 0 0 1-7-7L13 2M6 15l9-9",
  spark: "M10 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2zM19 2v6m-3-3h6",
  undo: "M9 5l-6 6 6 6M3 11h12a6 6 0 0 1 6 6",
  plus: "M4 12h16M12 4v16",
  eye: "M2 12Q12 -3 22 12Q12 27 2 12M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3",
};
for (let el of document.querySelectorAll("[data-icon]"))
  el.insertAdjacentHTML(
    "afterbegin",
    '<svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="' +
      icons[el.dataset.icon] +
      '"/></svg>',
  );
let state = fresh(),
  sample = true,
  history = [],
  rates = defaultRates(),
  key = "",
  server = false,
  locked = false,
  code = "",
  rec,
  timer;
const binding = ["none", "staple", "spiral"];
function el(tag, text = "", cls = "", parent = box) {
  const n = document.createElement(tag);
  n.className = cls;
  n.textContent = text;
  parent.append(n);
  return n;
}
function button(text, fn, cls = "", p = box) {
  let b = el("button", text, cls, p);
  b.onclick = fn;
  return b;
}
function open(title) {
  box.querySelector("audio")?.pause();
  box.replaceChildren();
  $("error").textContent = "";
  $("title").textContent = title;
  if (!modal.open) modal.showModal();
  $("title").focus({ preventScroll: true });
  modal.scrollTop = 0;
}
function message(s, bad = false) {
  $("notice").textContent = s;
  $("notice").className = bad ? "problem" : "";
}
function err(e) {
  if (modal.open) $("error").textContent = e.message;
  else message(e.message, true);
}
async function busy(label, fn) {
  $("busy").hidden = false;
  $("work").textContent = label;
  document.querySelector("main").inert = true;
  document.querySelector("header").inert = true;
  document.querySelector(".dock").inert = true;
  try {
    await fn();
  } catch (e) {
    err(e);
  } finally {
    $("busy").hidden = true;
    for (let s of ["main", "header", ".dock"])
      document.querySelector(s).inert = false;
  }
}
const example = languages["en-IN"].sample;
const customer = $("customerLanguage");
function languageOptions(select) {
  for (const [code, l] of Object.entries(languages))
    el("option", l.name, "", select).value = code;
}
languageOptions(customer);
customer.onchange = () => {
  const input = $("instruction");
  const preset = Object.values(languages).find(
    (l) => l.sample === input.value || l.unclear === input.value,
  );
  if (preset)
    input.value =
      languages[customer.value][
        preset.sample === input.value ? "sample" : "unclear"
      ];
  input.placeholder = languages[customer.value].sample;
  input.lang = htmlLanguage(customer.value);
};
for (let i = 0; i < 86; i++) {
  const bar = el("i", "", "", $("signal"));
  bar.style.height =
    Math.round(6 + 28 * Math.abs(Math.sin(i * 1.7) * Math.sin(i * 0.21 + 1))) +
    "px";
  bar.style.animationDelay = -(i % 11) * 0.06 + "s";
}
function start(useSample) {
  state = fresh();
  history = [];
  sample = useSample;
  if (sample) {
    state.pages = samplePages();
    state = apply(state, quick(example));
  }
  $("instruction").value = sample ? languages[customer.value].sample : "";
  message("");
  render();
}
function commit(next) {
  history.push(state);
  if (history.length > 20) history.shift();
  state = next;
  modal.close();
  const tiles = $("tiles");
  const index = tiles
    ? [...tiles.children].indexOf(document.activeElement?.closest(".tile"))
    : -1;
  render();
  if (index >= 0) {
    const target =
      $("tiles")?.children[
        Math.min(index, state.pages.length - 1)
      ]?.querySelector(".thumb") || $("add");
    target.focus({ preventScroll: true });
  }
  message("");
}
function change(values) {
  commit({ ...state, ...values });
}
function modify(i, values) {
  change({
    pages: state.pages.map((p, j) => (j === i ? { ...p, ...values } : p)),
  });
}
function dupes() {
  let seen = new Map(),
    d = [];
  state.pages.forEach((p, i) => {
    if (seen.has(p.sig)) {
      const first = seen.get(p.sig);
      if (
        !state.kept?.includes(p.id) ||
        !state.kept.includes(state.pages[first].id)
      )
        d.push([first, i]);
    } else seen.set(p.sig, i);
  });
  return d;
}
function render() {
  const list = $("lineup"),
    n = state.pages.length,
    q = quote(state, rates),
    d = dupes();
  $("job").textContent = sample ? "Sample job · Pune" : "Local print job";
  $("lead").textContent = sample
    ? "Try the sample or start with your own files."
    : "Check the pages, set print options and review your quote.";
  $("visual").hidden = !sample;
  $("clarifyDemo").hidden = !sample || connected();
  $("minus").disabled = state.copies <= 1;
  $("plus").disabled = state.copies >= 99;
  $("add").lastChild.textContent = sample ? "Use my files" : "Add files";
  $("fileHint").textContent =
    (sample
      ? "Try the sample or replace it with your own files. "
      : "PDF, JPG, PNG or WebP. ") + "Tap a page to move it or check ink.";
  $("undo").disabled = !history.length;
  $("count").textContent = "· " + n;
  $("copies").value = state.copies;
  $("duplicates").hidden = !d.length;
  $("duplicates").textContent =
    d.length + " possible duplicate" + (d.length > 1 ? "s" : "");
  for (let id of ["sides", "binding"])
    Array.from($(id).children).forEach((b, i) =>
      b.setAttribute(
        "aria-pressed",
        String(
          id === "sides" ? state.duplex === !!i : state.binding === binding[i],
        ),
      ),
    );
  $("shopName").textContent = shop.shopName;
  $("contact").textContent = shop.contact;
  $("foot").textContent = shop.foot;
  $("quoteLabel").textContent =
    "Quotation · " +
    (sample ? "Sample" : new Date().toLocaleDateString("en-IN"));
  $("units").textContent = [
    q.sheets + (q.sheets === 1 ? " sheet" : " sheets"),
    q.blank + (q.blank === 1 ? " blank side" : " blank sides"),
    state.copies + (state.copies === 1 ? " copy" : " copies"),
  ].join(" · ");
  $("sideInfo").textContent = state.duplex ? "Double-sided" : "Single-sided";
  $("pricing").replaceChildren();
  for (const [name, count, rate] of [
    ["Colour", q.colour, rates.colour],
    ["B&W", q.mono, rates.mono],
    [
      state.binding === "spiral" ? "Spiral" : "Staple",
      n && state.binding !== "none" ? state.copies : 0,
      rates[state.binding],
    ],
  ]) {
    if (!count) continue;
    const row = el("div", "", "row", $("pricing"));
    const label = el("span", name + " ", "", row);
    el("small", count + " × " + money(rate), "", label);
    el("b", money(count * rate), "", row);
  }
  $("total").textContent = money(q.sum);
  $("dockTotal").textContent = money(q.sum);
  for (const id of [
    "review",
    "dockReview",
    "printQuote",
    "sheets",
    "range",
    "apply",
  ])
    $(id).disabled = !n;
  list.replaceChildren();
  if (!n) {
    let a = el("div", "", "empty", list);
    el("h3", "Start with a PDF or photo", "", a);
    el("p", "Up to 30 pages and 25 MB per batch.", "hint", a);
    button("Choose files", () => $("files").click(), "wide", a);
    return;
  }
  let grid = el("div", "", "", list);
  grid.id = "tiles";
  state.pages.forEach((p, i) => {
    let tile = el("div", "", "tile", grid),
      b = button("", () => page(i), "thumb", tile);
    b.setAttribute(
      "aria-label",
      "Edit page " + (i + 1) + " of job, " + p.name + ", source page " + p.num,
    );
    b.append(show(p));
    el("span", String(i + 1).padStart(2, "0"), "num", b);
    if (d.some((x) => x[1] === i)) el("span", "Check repeat", "dup", b);
    let title = el("span", p.name, "file", tile);
    title.title = p.name;
    let ink = button(
      (p.colour ? "Colour" : "B&W") +
        " · p" +
        p.num +
        (p.front ? " · Front" : ""),
      () => {
        modify(i, { colour: !p.colour });
        $("tiles").children[i].lastChild.focus({ preventScroll: true });
      },
      "ink" + (p.colour ? " colour" : ""),
      tile,
    );
    ink.setAttribute(
      "aria-label",
      "Page " + (i + 1) + " " + ink.textContent + ", switch ink",
    );
  });
}
// Optional requests never commit an order. Ignore replies after the user leaves.
function assist(label, pending, run, parent = box) {
  const trigger = button(
    label,
    async () => {
      trigger.disabled = true;
      result.textContent = pending;
      try {
        const render = await run();
        if (!modal.open || !trigger.isConnected) return;
        result.replaceChildren();
        render(result);
        trigger.hidden = true;
      } catch (e) {
        result.textContent = e.message;
      } finally {
        trigger.disabled = false;
      }
    },
    "wide",
    parent,
  );
  const result = el("div", "", "advice", parent);
  result.setAttribute("role", "status");
  return trigger;
}

function inkSaver(i) {
  const p = state.pages[i];
  open("Ink Saver · Page " + (i + 1));
  const preview = show({ ...p, colour: true }, 420);
  box.append(preview);
  el(
    "p",
    "Clef checks whether black and white would hide important details. Sending shares this page preview with Sarvam. Only send it with the customer’s permission.",
    "hint",
  );
  assist("Send preview to Clef", "Checking colour detail…", async () => {
    const { scores } = await api("ink", {
      consent: true,
      image: preview.toDataURL("image/jpeg", 0.8),
    });
    return (out) => {
      const colour = scores.colour >= 0.8;
      if (!colour && scores.colour > 0.2) {
        el(
          "p",
          "Clef is unsure. Check the original and choose the ink manually.",
          "",
          out,
        );
        return;
      }
      const ink = colour ? "colour" : "B&W";
      el(
        "strong",
        colour
          ? "Colour may preserve important details."
          : "B&W may work for this page.",
        "",
        out,
      );
      if (p.colour === colour) {
        el("p", "Already set to " + ink + ". No change needed.", "hint", out);
        return;
      }
      const pages = state.pages.map((page, j) =>
        j === i ? { ...page, colour } : page,
      );
      const before = quote(state, rates).sum,
        after = quote({ ...state, pages }, rates).sum;
      const delta = after - before;
      el(
        "p",
        "Order total " +
          money(before) +
          " → " +
          money(after) +
          (delta < 0
            ? " · Save " + money(-delta)
            : delta > 0
              ? " · Add " + money(delta)
              : ""),
        "",
        out,
      );
      button(
        "Apply " + ink + " to page " + (i + 1),
        () => modify(i, { colour }),
        "primary wide",
        out,
      );
    };
  });
  button("Back to page", () => page(i), "wide");
}

function checkPlan(text, plan, confirmed) {
  assist(
    "Double-check with Prism",
    "Comparing the request and print settings…",
    async () => {
      const { scores } = await api("check", {
        text,
        current: current(),
        proposed: plan,
        confirmed,
      });
      const questions = {
        pages:
          "Are all the right pages included, in order and correctly rotated?",
        ink: "Which pages should be in colour?",
        copies: "How many copies did the customer request?",
        duplex: "Should it print on one side or both sides?",
        front: "Which pages should start on a fresh sheet?",
        binding: "Should it be stapled, spiral bound or left loose?",
      };
      return (out) => {
        const flags = Object.keys(questions).filter((id) => scores[id] < 0.8);
        el(
          "strong",
          flags.length
            ? "Confirm with the customer"
            : "Prism found no obvious mismatch. Check before applying.",
          "",
          out,
        );
        for (const id of flags) el("p", questions[id], "", out);
      };
    },
  );
}

function translateQuote(lang) {
  const area = el("div");
  function refresh() {
    area.replaceChildren();
    const language = lang.value;
    if (language === "en-IN") {
      el(
        "p",
        "Choose an Indian language for a translated customer quote.",
        "hint",
        area,
      );
      return;
    }
    assist(
      "Translate quote",
      "Translating print instructions…",
      async () => {
        const q = quote(state, rates);
        const { text } = await api("translate", {
          language,
          duplex: state.duplex,
          binding: state.binding,
          blank: q.blank > 0,
        });
        const { labels } = languages[language];
        const values = [money(q.sum), state.copies, q.sheets, q.colour, q.mono];
        const summary =
          labels.map((label, i) => label + " · " + values[i]).join("\n") +
          "\n\n" +
          text;
        return (out) => {
          el("div", summary, "receipt", out).lang = htmlLanguage(language);
          el(
            "p",
            "Check the translation with the customer before printing.",
            "hint",
            out,
          );
          button(
            "Save translated quote (.txt)",
            () =>
              save(
                new Blob([summary], { type: "text/plain;charset=utf-8" }),
                "PrintReady-" + language + ".txt",
              ),
            "wide",
            out,
          );
          if (summary.length <= 500)
            assist(
              "Hear translated quote",
              "Preparing Bulbul audio…",
              async () => {
                const { audio } = await api("speak", {
                  language,
                  translated: true,
                  text: summary,
                });
                return (result) => {
                  const player = el("audio", "", "", result);
                  player.controls = true;
                  player.setAttribute("aria-label", "Translated quote");
                  player.style.width = "100%";
                  player.src = "data:audio/wav;base64," + audio;
                  const pause = () => player.pause();
                  lang.addEventListener("change", pause, { once: true });
                  modal.addEventListener("close", pause, { once: true });
                  player.play().catch(() => {});
                };
              },
              out,
            );
        };
      },
      area,
    );
  }
  lang.addEventListener("change", refresh);
  refresh();
}

function page(i) {
  let p = state.pages[i];
  open("Page " + (i + 1) + " · " + p.name);
  box.append(show(p, 620));
  let l = el("label", "Move to position"),
    sel = el("select", "", "", l);
  state.pages.forEach((_, j) => sel.add(new Option(j + 1, j, false, j === i)));
  sel.onchange = () => {
    let a = [...state.pages];
    a.splice(i, 1);
    a.splice(+sel.value, 0, p);
    change({ pages: a });
  };
  let g = el("div", "", "group");
  button(
    "Rotate 90°",
    () => {
      modify(i, { rotation: (p.rotation + 90) % 360 });
      page(i);
    },
    "",
    g,
  );
  button(
    p.colour ? "Use B&W" : "Use colour",
    () => modify(i, { colour: !p.colour }),
    "",
    g,
  );
  button(
    "Remove",
    () => change({ pages: state.pages.filter((_, k) => i !== k) }),
    "danger",
    g,
  );
  button(
    p.front ? "Allow either side" : "Start on a fresh sheet",
    () => modify(i, { front: !p.front }),
    "wide",
  );
  if (connected()) button("Ink Saver · Clef", () => inkSaver(i), "wide");
  else
    el(
      "p",
      "Connect Sarvam in Quick commands to check this page with Ink Saver.",
      "hint",
    );
}
function compare(resume = false) {
  const [[a, b]] = dupes();
  const pages = state.pages.filter((_, i) => i !== b);
  const after = quote({ ...state, pages }, rates);
  open("Keep both pages?");
  el(
    "p",
    "These scans look alike. Keep both for " +
      money(quote(state, rates).sum) +
      " or remove page " +
      (b + 1) +
      " for " +
      money(after.sum) +
      ".",
  );
  const pair = el("div", "", "sheet");
  for (const i of [a, b]) {
    const p = state.pages[i];
    const side = el(
      "div",
      "Page " + (i + 1) + " · " + (p.colour ? "Colour" : "B&W"),
      "",
      pair,
    );
    side.append(show(p));
  }
  const resolve = (values) => {
    change(values);
    if (dupes().length) compare(resume);
    else if (resume) review();
    else $("undo").focus({ preventScroll: true });
  };
  const actions = el("div", "", "group choices");
  button(
    "Keep both",
    () =>
      resolve({
        kept: [
          ...new Set([
            ...(state.kept || []),
            state.pages[a].id,
            state.pages[b].id,
          ]),
        ],
      }),
    "",
    actions,
  );
  button(
    "Remove page " + (b + 1),
    () => resolve({ pages }),
    "primary",
    actions,
  );
}
$("duplicates").onclick = () => compare();
$("range").onclick = () => {
  open("Change a page range");
  let l = el("label", "Current page numbers"),
    i = el("input", "", "", l);
  i.placeholder = "1, 3-5";
  el(
    "p",
    "Numbers refer to the lineup before any automatic blank sides.",
    "hint",
  );
  for (let [name, prop] of [
    ["Colour", { colour: true }],
    ["B&W", { colour: false }],
    ["Start each on a new sheet", { front: true }],
    ["Remove selected pages", null],
  ]) {
    button(
      name,
      () => {
        try {
          let a = parseRange(i.value, state.pages.length);
          change({
            pages: state.pages.flatMap((p, j) =>
              !a.includes(j + 1) ? [p] : prop ? [{ ...p, ...prop }] : [],
            ),
          });
        } catch (e) {
          err(e);
        }
      },
      "wide",
    );
  }
};
$("sheets").onclick = () => {
  open("Sheet preview · One copy");
  const a = layout(state),
    k = state.duplex ? 2 : 1;
  for (let i = 0; i < a.length; i += k) {
    el("h3", "Sheet " + (1 + i / k));
    let row = el("div", "", "sheet");
    a.slice(i, i + k).forEach((p, j) => {
      let z = el(
        "div",
        (j ? "Back" : "Front") +
          " · " +
          (p ? "Page " + (state.pages.indexOf(p) + 1) : "Blank"),
        "",
        row,
      );
      z.append(show(p));
    });
  }
};
$("undo").onclick = () => {
  if (history.length) {
    state = history.pop();
    render();
    message("Last change undone.");
  }
};
$("reset").onclick = () => {
  if (
    !state.pages.length ||
    confirm("Clear this job and start with your files?")
  )
    start(false);
};
$("load").onclick = () => {
  if (!state.pages.length || confirm("Replace this job with the sample?"))
    start(true);
};
$("sides").onclick = (e) => {
  if (e.target.tagName === "BUTTON")
    change({ duplex: e.target.textContent === "Double" });
};
Array.from($("binding").children).forEach(
  (b, i) => (b.onclick = () => change({ binding: binding[i] })),
);
$("copies").onchange = (e) => {
  let v = +e.target.value;
  if (!Number.isInteger(v) || v < 1 || v > 99) {
    e.target.value = state.copies;
    message("Choose 1–99 copies.", true);
  } else change({ copies: v });
};
$("minus").onclick = () => change({ copies: Math.max(1, state.copies - 1) });
$("plus").onclick = () => change({ copies: Math.min(99, state.copies + 1) });
const shop = {
  shopName: "Pune Print House",
  contact: "Pune · Maharashtra",
  foot: "Please check your order before printing.",
};
const storeName = "printready.shop.v1";
const form = $("shopForm");
const rateLabels = {
  mono: "B&W per printed side",
  colour: "Colour per printed side",
  spiral: "Spiral per copy",
  staple: "Staple per copy",
};
for (const [name, label] of Object.entries(rateLabels)) {
  const field = el("input", "", "", el("label", label, "", $("fields")));
  Object.assign(field, {
    name,
    type: "number",
    min: 0,
    max: 9999,
    step: 0.01,
    required: true,
  });
}
try {
  const saved = JSON.parse(localStorage.getItem(storeName));
  for (const k of Object.keys(shop)) {
    const v = saved?.[k];
    if (typeof v === "string" && (k !== "shopName" || v.trim()))
      shop[k] = v.trim().slice(0, 65);
  }
  for (const k of Object.keys(rateLabels)) {
    const v = saved?.[k];
    if (Number.isFinite(v) && v >= 0 && v <= 9999)
      rates[k] = Math.round(v * 100) / 100;
  }
} catch {
  /* Storage may be unavailable in a private tab. */
}
let previousScroll = 0;
function shopView(active) {
  for (const id of ["banner", "desk"]) $(id).hidden = active;
  $("prefs").hidden = !active;
  document.querySelector(".dock").hidden = active;
  $("shop").disabled = $("reset").disabled = active;
  if (active) previousScroll = window.scrollY;
  window.scrollTo(0, active ? 0 : previousScroll);
  $(active ? "back" : "shop").focus({ preventScroll: true });
}
const shopKeys = [...Object.keys(shop), ...Object.keys(rateLabels)];
const currentValue = (k) => String(shop[k] ?? rates[k]);
$("shop").onclick = () => {
  for (const k of shopKeys) form.elements[k].value = currentValue(k);
  form.elements.shopName.setCustomValidity("");
  shopView(true);
};
$("defaults").onclick = () => {
  for (const k of Object.keys(rateLabels))
    form.elements[k].value = defaultRates()[k];
};
$("back").onclick = () => {
  if (!shopKeys.some((k) => form.elements[k].value !== currentValue(k)))
    return shopView(false);
  open("Discard unsaved changes?");
  el("p", "Your shop details and rates have not been saved.");
  const actions = el("div", "", "group choices");
  button("Keep editing", () => modal.close(), "", actions);
  button(
    "Discard changes",
    () => {
      modal.close();
      shopView(false);
    },
    "primary",
    actions,
  );
};
form.elements.shopName.oninput = (e) => e.target.setCustomValidity("");
form.onsubmit = (e) => {
  e.preventDefault();
  const field = form.elements.shopName;
  if (!field.value.trim()) {
    field.setCustomValidity("Enter a shop name.");
    field.reportValidity();
    return;
  }
  for (const k of Object.keys(shop)) shop[k] = form.elements[k].value.trim();
  for (const k of Object.keys(rateLabels)) rates[k] = +form.elements[k].value;
  let saved = true;
  try {
    localStorage.setItem(storeName, JSON.stringify({ ...shop, ...rates }));
  } catch {
    saved = false;
  }
  render();
  shopView(false);
  message(
    saved ? "Shop settings saved." : "Settings apply until this tab closes.",
  );
};
function printQuote() {
  modal.close();
  window.print();
}
$("printQuote").onclick = printQuote;
$("jump").onclick = () => {
  $("rail").scrollIntoView();
  $("printQuote").focus({ preventScroll: true });
};
$("visual").onclick = () => {
  open("Sample order");
  el(
    "p",
    "“Pehle do pages colour mein, baaki black and white, double side, do copies aur spiral binding.”",
  );
  const preview = el("div", "", "demoPages");
  const job = samplePages();
  for (let i = 0; i < job.length; i++) {
    const side = el("div", i < 2 ? "Colour" : "B&W", "", preview);
    side.style.animationDelay = i * 0.25 + "s";
    side.prepend(show({ ...job[i], colour: i < 2 }, 160));
  }
  el(
    "p",
    "Two double-sided copies with spiral binding. Pages 3 and 6 look alike. Compare them before printing.",
    "hint",
  );
  button("Back to order", () => modal.close(), "primary wide");
};
$("add").onclick = () => $("files").click();
$("files").onchange = async (e) => {
  const files = [...e.target.files];
  e.target.value = "";
  if (!files.length) return;
  if (
    sample &&
    history.length &&
    !confirm("Replace this sample with your files?")
  )
    return;
  await busy("Preparing pages…", async () => {
    let pages = sample ? [] : [...state.pages],
      file = Math.max(0, ...pages.map((p) => p.file)),
      added = 0;
    if (files.reduce((a, f) => a + f.size, 0) > 25e6)
      throw Error("Choose files totalling 25 MB or less.");
    function check(n) {
      if (pages.length + n > 30)
        throw Error("This build supports up to 30 pages. Add a smaller set.");
    }
    for (let f of files) {
      file++;
      $("work").textContent = "Reading " + f.name;
      check(1);
      if (/\.pdf$/i.test(f.name)) {
        const lib = await import("/vendor/pdf.min.mjs");
        lib.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs";
        // PDF.js 6 releases documents through the loading task. wasmUrl serves the
        // JBIG2, JPEG 2000 and ICC decoders that scanned PDFs often need.
        const task = lib.getDocument({
          data: new Uint8Array(await f.arrayBuffer()),
          useSystemFonts: true,
          wasmUrl: "/vendor/",
        });
        try {
          const pdf = await task.promise;
          check(pdf.numPages);
          for (let n = 1; n <= pdf.numPages; n++) {
            let page = await pdf.getPage(n),
              v = page.getViewport({ scale: 1 }),
              vp = page.getViewport({
                scale: Math.min(1240 / v.width, 1755 / v.height),
              });
            let c = canvas(Math.ceil(vp.width), Math.ceil(vp.height));
            await page.render({
              canvasContext: c.getContext("2d"),
              viewport: vp,
            }).promise;
            pages.push(makePage(fit(c), f.name, file, n));
            page.cleanup();
            added++;
          }
        } catch (e) {
          if (e.message.includes("30 pages")) throw e;
          throw Error(
            "Could not read " + f.name + ". Try an unlocked PDF. " + e.message,
          );
        } finally {
          await task.destroy();
        }
      } else {
        if (!/\.(jpe?g|png|webp)$/i.test(f.name))
          throw Error("Unsupported format. Choose PDF, JPEG, PNG or WebP.");
        let bitmap = await createImageBitmap(f);
        pages.push(makePage(fit(bitmap, 1240, 0, false, 35), f.name, file, 1));
        bitmap.close();
        added++;
      }
    }
    if (sample) {
      start(false);
      state.pages = pages;
      render();
    } else change({ pages });
    message(
      added +
        (added === 1 ? " page" : " pages") +
        " added in B&W. Check orientation and select colour pages.",
    );
  });
};
function current() {
  return {
    order: state.pages.map((_, i) => i + 1),
    colour: state.pages.flatMap((p, i) => (p.colour ? [i + 1] : [])),
    front: state.pages.flatMap((p, i) => (p.front ? [i + 1] : [])),
    copies: state.copies,
    duplex: state.duplex,
    binding: state.binding,
    rotate: [],
    questions: [],
  };
}
function quick(text) {
  let plan = current();
  const seen = new Map();
  const set = (key, value) => recordSetting(plan, seen, key, value);
  if (Object.values(languages).some((l) => l.unclear === text))
    return {
      ...plan,
      copies: 2,
      duplex: true,
      binding: "spiral",
      needs: ["colour"],
    };
  if (Object.values(languages).some((l) => l.sample === text)) text = example;
  for (let c of text
    .toLowerCase()
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean)) {
    let m;
    if ((m = c.match(/^(\d+) (?:cop(?:y|ies)|sets?)(?: total)?$/))) {
      if (+m[1] < 1 || +m[1] > 99) throw Error("Choose 1–99 copies.");
      set("copies", Number(m[1]));
    } else if ((m = c.match(/^first (\d+) pages? colou?r$/))) {
      if (+m[1] > state.pages.length || +m[1] < 1)
        throw Error("Check the number of colour pages.");
      set(
        "colour",
        plan.order.filter((i) => i <= +m[1]),
      );
    } else if (c === "rest b&w" && /first \d+ pages? colou?r/i.test(text))
      continue;
    else if (c === "all b&w") set("colour", []);
    else if (/^all colou?r$/.test(c)) set("colour", [...plan.order]);
    else if (
      [
        "duplex",
        "double-sided",
        "double sided",
        "both sides",
        "back to back",
      ].includes(c)
    )
      set("duplex", true);
    else if (["single-sided", "single sided"].includes(c)) set("duplex", false);
    else if (["spiral binding", "spiral", "staple", "no binding"].includes(c))
      set("binding", c === "no binding" ? "none" : c.split(" ")[0]);
    else if ((m = c.match(/^remove (?:pages? )?([\d-]+)$/))) {
      let ids = parseRange(m[1], state.pages.length);
      for (let k of ["colour", "front", "order"])
        plan[k] = plan[k].filter((i) => !ids.includes(i));
    } else
      throw Error(
        "Unknown quick command “" +
          c +
          "”. Use Examples or connect Sarvam for free-form requests.",
      );
  }
  return plan;
}
const ticket = (s) => jobTicket(s, rates);
function orderLine(text) {
  const row = el("div", "", "orderLine");
  el("span", "“" + text + "”", "hint", row).dir = "auto";
  button(
    "Edit",
    () => {
      modal.close();
      $("instruction").focus();
    },
    "editOrder",
    row,
  );
}

function showDraft(job, text, previous = [], saved) {
  const { plan, pending, confirmed } = job;
  const back = () => {
    const last = previous.at(-1);
    showDraft(last, text, previous.slice(0, -1), confirmed[last.pending[0]]);
  };
  if (!pending.length) {
    proposed(
      { ...apply(state, plan), kept: state.kept },
      text,
      plan,
      Object.keys(confirmed),
      previous.length ? back : null,
    );
    return;
  }
  const key = pending[0],
    lang = $("customerLanguage").value,
    l = languages[lang];
  open("Clarify order");
  orderLine(text);
  const count = previous.length + 1;
  const card = el("section", "", "decision");
  card.lang = htmlLanguage(lang);
  card.dataset.field = key;
  el(
    "div",
    count + " / " + (previous.length + pending.length),
    "stepCount",
    card,
  );
  const heading = el("h3", l.questions[key], "", card);
  heading.id = "decisionTitle";
  card.setAttribute("aria-labelledby", heading.id);
  if (lang !== "en-IN")
    el("p", languages["en-IN"].questions[key], "hint", card).lang = "en";
  const choices = el("div", "", "decisionChoices", card);
  let value;
  const controls = [];
  const selection = el("div", "", "selection", card);
  selection.setAttribute("role", "status");
  function choice(label, v, fn) {
    const b = button(label, fn, "", choices);
    b.setAttribute("aria-pressed", "false");
    controls.push([b, v]);
  }
  function choose(v) {
    value = v;
    for (const [b, n] of controls)
      b.setAttribute(
        "aria-pressed",
        String(Array.isArray(v) ? v.includes(n) : v === n),
      );
    selection.textContent = Array.isArray(v)
      ? v.length
        ? v.join(", ")
        : l.none
      : "";
    next.disabled = v === undefined;
    $("error").textContent = "";
  }
  if (key === "copies") {
    const input = el("input", "", "", card);
    input.type = "text";
    input.inputMode = "numeric";
    input.placeholder = "1–99";
    input.setAttribute("aria-label", l.questions.copies);
    if (saved !== undefined) input.value = String(saved);
    input.oninput = () => {
      const count = copyNumber(input.value);
      choose(count);
      input.setAttribute("aria-invalid", String(count === undefined));
      if (count === undefined) selection.textContent = "1–99";
    };
    for (const n of [1, 2, 3, 4, 5])
      choice(String(n), n, () => {
        input.removeAttribute("aria-invalid");
        input.value = String(n);
        choose(n);
      });
  } else if (key === "duplex" || key === "binding") {
    const items =
      key === "duplex"
        ? [
            [false, l.single],
            [true, l.double],
          ]
        : [
            ["none", l.unbound],
            ["staple", l.staple],
            ["spiral", l.spiral],
          ];
    for (const [v, label] of items) choice(label, v, () => choose(v));
  } else {
    const tools = el("div", "", "decisionTools", card);
    if (key !== "remove")
      button(l.all, () => choose([...plan.order]), "", tools);
    button(l.none, () => choose([]), "", tools);
    choices.classList.add("pageChoices");
    for (const id of plan.order) {
      choice(String(id), id, () => {
        const ids = new Set(value);
        if (ids.has(id)) ids.delete(id);
        else ids.add(id);
        choose(plan.order.filter((n) => ids.has(n)));
      });
    }
  }
  const actions = el("div", "", "decisionActions");
  if (previous.length) button("Back", back, "", actions);
  const next = button(
    pending.length === 1 ? l.review : l.next,
    () => {
      try {
        showDraft(resolve(state, job, value), text, [...previous, job]);
      } catch (e) {
        err(e);
      }
    },
    "primary",
    actions,
  );
  next.lang = card.lang;
  next.disabled = true;
  if (saved !== undefined) choose(saved);
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}

function proposed(next, text, plan, confirmed, back) {
  open("Confirm changes");
  orderLine(text);
  el(
    "p",
    "Check source pages and ink before applying. Nothing has been printed.",
    "hint",
  );
  const removed = state.pages.filter(
    (p) => !next.pages.some((a) => a.id === p.id),
  );
  if (removed.length)
    el(
      "p",
      "Will remove " + removed.map((p) => p.name + " p" + p.num).join(", "),
      "danger",
    );
  const compare = el("table", "", "compare");
  const row = el("tr", "", "", el("thead", "", "", compare));
  for (const title of ["Setting", "Current", "Proposed"])
    el("th", title, "", row).scope = "col";
  const rows = el("tbody", "", "", compare);
  const total = (s) => quote(s, rates).sum;
  const numbers = (s, test) =>
    s.pages.flatMap((p, i) => (test(p) ? [i + 1] : [])).join(", ") || "None";
  for (const [name, read] of [
    ["Pages", (s) => s.pages.length],
    ["Colour pages", (s) => numbers(s, (p) => p.colour)],
    ["Copies", (s) => s.copies],
    ["Sides", (s) => (s.duplex ? "Double" : "Single")],
    ["Binding", (s) => s.binding[0].toUpperCase() + s.binding.slice(1)],
    ["Total", (s) => money(total(s))],
  ]) {
    const tr = el("tr", "", "", rows),
      a = read(state),
      b = read(next);
    el("th", name, "", tr).scope = "row";
    el("td", a, "", tr);
    el("td", b, a === b ? "" : "changed", tr);
  }
  const delta = Math.round((total(next) - total(state)) * 100) / 100;
  if (delta !== 0)
    el(
      "p",
      (delta < 0 ? "Save " : "Extra cost ") +
        money(Math.abs(delta)) +
        " on this order.",
      "difference",
    );
  const detail = el("details");
  detail.open = next.pages.some(
    (p, i) =>
      p.id !== state.pages[i]?.id ||
      p.rotation !== state.pages[i]?.rotation ||
      p.front !== state.pages[i]?.front,
  );
  el("summary", "Page order & job ticket", "", detail);
  el("div", ticket(next), "receipt", detail);
  if (back) button("Change answer", back, "wide");
  if (connected()) checkPlan(text, plan, confirmed);
  button(
    "Apply these changes",
    () => {
      commit(next);
      message("Order applied. Check sheet view before export.");
    },
    "primary wide",
  );
}
const connected = () => !!(server || key || code);
function mode() {
  $("clarifyDemo").hidden = !sample || connected();
  $("mode").textContent = connected() ? "Sarvam mode" : "Quick commands";
}
fetch("/api/status")
  .then((r) => r.json())
  .then((d) => {
    server = !!d.ready;
    locked = !!d.locked;
    mode();
  })
  .catch(() => {});
$("settings").onclick = () => {
  open("Sarvam settings");
  el(
    "p",
    "Choose Saaras for transcription or Dictate for a cleaned-up version alongside the original. Sarvam 105B plans the job. Check orders with Prism, review ink with Clef, translate quotes or hear spoken estimates.",
  );
  el(
    "p",
    "Sarvam receives the requested audio, order text, settings or quote wording. Scan slip and Ink Saver each send one image preview only after approval. Original files and filenames stay on your device.",
    "hint",
  );
  if (server) {
    el("p", "Server key configured.");
    return;
  }
  if (locked) {
    const label = el("label", "Demo access code"),
      input = el("input", "", "", label);
    input.type = "password";
    input.autocomplete = "off";
    input.placeholder = code ? "Code active" : "Enter code";
    button(
      "Use access code",
      () => {
        if (!input.value.trim()) return;
        code = input.value.trim();
        key = "";
        mode();
        modal.close();
        message("Access code set. The next request will check it.");
      },
      "primary wide",
    );
  }
  let l = el("label", "Optional Indus API key"),
    x = el("input", "", "", l);
  x.type = "password";
  x.autocomplete = "off";
  x.placeholder = key ? "Session key active" : "Enter key";
  el(
    "p",
    "The key is held in memory in this tab and sent via the private server for each AI request. It clears on reload. Use only on a trusted deployment.",
    "hint",
  );
  button(
    "Use session key",
    () => {
      if (!x.value.trim()) return;
      x.type = "password";
      key = x.value.trim();
      code = "";
      x.value = "";
      mode();
      modal.close();
      message("Session key set. The next request will test it.");
    },
    "primary wide",
  );
  button(
    "Clear key · Use quick commands",
    () => {
      key = "";
      code = "";
      mode();
      modal.close();
    },
    "wide",
  );
};
async function api(route, data) {
  const audio = route === "listen" || route === "dictate";
  let r = await fetch("/api/" + route, {
    method: "POST",
    headers: {
      "X-PrintReady": "1",
      ...(key ? { "X-Sarvam-Key": key } : {}),
      ...(route === "slip" ? { "X-Slip-Consent": "yes" } : {}),
      ...(code ? { "X-PrintReady-Code": encodeURIComponent(code) } : {}),
      "Content-Type":
        route === "slip"
          ? "image/jpeg"
          : audio
            ? "audio/wav"
            : "application/json",
    },
    body: audio || route === "slip" ? data : JSON.stringify(data),
    signal: AbortSignal.timeout(route === "speak" ? 100000 : 75000),
  });
  let obj = await r
    .json()
    .catch(() => ({ error: "Service unavailable. Try again." }));
  if (!r.ok || obj.error) throw Error(obj.error || "Try again.");
  return obj;
}
$("scanSlip").onclick = () =>
  connected() ? $("slipFile").click() : $("settings").click();
$("slipFile").onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  await busy("Preparing a private preview…", async () => {
    if (
      !["image/jpeg", "image/webp", "image/png"].includes(file.type) ||
      file.size > 12000000
    )
      throw Error("Choose a JPG, PNG or WebP slip under 12 MB.");
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
    const preview = canvas(
      Math.max(1, Math.round(bitmap.width * scale)),
      Math.max(1, Math.round(bitmap.height * scale)),
    );
    const ctx = preview.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, preview.width, preview.height);
    ctx.drawImage(bitmap, 0, 0, preview.width, preview.height);
    bitmap.close();
    const jpg = (quality) =>
      new Promise((done) => preview.toBlob(done, "image/jpeg", quality));
    let blob = await jpg(0.85);
    if (blob?.size > 800000) blob = await jpg(0.58);
    if (!blob || blob.size > 800000)
      throw Error("Crop the image to the instructions and try again.");
    open("Read a print order");
    el(
      "p",
      "Only send the order slip with the customer’s permission. Crop out names and phone numbers first. Sarvam Document AI will receive this image. It won’t be added to your pages.",
      "hint",
    );
    preview.setAttribute("aria-label", "Order slip preview");
    box.append(preview);
    assist(
      "Send slip to Document AI",
      "Reading the slip… This can take up to a minute.",
      async () => {
        const { text } = await api("slip", blob);
        return (out) => {
          el("h3", "Check against the photo", "", out);
          el("p", text, "receipt", out).dir = "auto";
          button(
            "Use these instructions",
            () => {
              $("instruction").value = text;
              modal.close();
              $("instruction").focus();
              message(
                "Review the order and correct any numbers before applying.",
              );
            },
            "primary wide",
            out,
          );
        };
      },
    );
  });
};
$("guide").onclick = () => {
  open("Try an order");
  el(
    "p",
    "Tap to insert a preset. Quick mode also accepts comma-separated English commands. Use Sarvam mode for free-form speech and mixed languages.",
    "hint",
  );
  for (let t of [
    languages[customer.value].sample,
    languages[customer.value].unclear,
    "All B&W, single-sided, 1 copy, staple",
    "Remove page 3, double-sided, no binding",
  ]) {
    button(
      t,
      () => {
        $("instruction").value = t;
        modal.close();
        $("instruction").focus();
      },
      "wide",
    );
  }
};
$("clarifyDemo").onclick = () => {
  if (!sample || connected()) return;
  $("instruction").value = languages[customer.value].unclear;
  $("apply").click();
};
$("apply").onclick = () =>
  busy("Checking your order…", async () => {
    let text = $("instruction").value.trim();
    if (!text) throw Error("Enter instructions or choose an example.");

    let plan = connected()
      ? await api("plan", {
          text,
          language: customer.value,
          current: current(),
          pages: state.pages.map((p, i) => ({
            id: i + 1,
            file: p.file,
            sourcePage: p.num,
          })),
        })
      : quick(text);
    const extraDecisions = [];
    // Only compare with the offline grammar if the whole instruction parses.
    // Free-form orders always reach planning, including corrections.
    if (connected()) {
      let exact;
      try {
        exact = quick(text);
      } catch {
        /* free-form */
      }
      for (const field of exact?.needs || []) extraDecisions.push(field);
    }
    showDraft(draft(state, plan, extraDecisions), text);
  });
async function speech(blob) {
  const route = $("voiceMode").value;
  await busy(
    route === "listen"
      ? "Transcribing with Saaras…"
      : "Preparing both versions with Dictate…",
    async () => {
      if (blob.size > 12e6) throw Error("Use an audio clip under 12 MB.");
      let ctx = new OfflineAudioContext(1, 1, 16000),
        buf = await ctx.decodeAudioData(await blob.arrayBuffer());
      if (buf.duration > 30) throw Error("Trim your clip to 30 seconds.");
      let data = buf.getChannelData(0),
        b = new ArrayBuffer(44 + data.length * 2),
        v = new DataView(b);
      function word(i, s) {
        for (let c of s) v.setUint8(i++, c.charCodeAt(0));
      }
      word(0, "RIFF");
      word(8, "WAVEfmt ");
      word(36, "data");
      for (let [i, n] of [
        [4, b.byteLength - 8],
        [16, 16],
        [24, 16000],
        [28, 32000],
        [40, b.byteLength - 44],
      ])
        v.setUint32(i, n, true);
      for (let [i, n] of [
        [20, 1],
        [22, 1],
        [32, 2],
        [34, 16],
      ])
        v.setUint16(i, n, true);
      data.forEach((n, i) =>
        v.setInt16(44 + i * 2, Math.min(1, Math.max(-1, n)) * 32767, true),
      );
      const result = await api(route, b);
      function insert(text) {
        $("instruction").value = text;
        modal.close();
        message("Check your transcript, then apply the order.");
        $("instruction").focus();
      }
      if (route === "listen") return insert(result.text);
      open("Review voice note");
      el(
        "p",
        "Check page numbers, corrections and copy counts. Choose a version to edit before applying.",
        "hint",
      );
      el("h3", "Original transcript");
      el("p", result.text, "receipt").dir = "auto";
      button("Use original", () => insert(result.text), "wide");
      if (result.clean && result.clean !== result.text) {
        el("h3", "Cleaned by Dictate");
        el("p", result.clean, "receipt").dir = "auto";
        button("Use cleaned order", () => insert(result.clean), "primary wide");
      } else
        el(
          "p",
          result.clean
            ? "Both versions match."
            : "Only the original transcript is available.",
          "hint",
        );
    },
  );
}
$("audioBtn").onclick = () =>
  connected() ? $("audio").click() : $("settings").click();
$("audio").onchange = (e) => {
  let f = e.target.files[0];
  e.target.value = "";
  if (f) speech(f);
};
$("record").onclick = async () => {
  if (rec?.state === "recording") {
    rec.stop();
    return;
  }
  if (!connected()) return $("settings").click();
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    let data = [];
    rec = new MediaRecorder(stream);
    rec.ondataavailable = (e) => data.push(e.data);
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      clearTimeout(timer);
      $("signal").classList.remove("recording");
      $("voiceMode").disabled = false;
      $("record").textContent = "Record";
      speech(new Blob(data, { type: rec.mimeType }));
    };
    rec.start();
    $("signal").classList.add("recording");
    $("voiceMode").disabled = true;
    $("record").textContent = "Stop";
    message(
      "Recording up to 29 seconds. Stopping sends audio for transcription.",
    );
    timer = setTimeout(() => rec.stop(), 29000);
  } catch {
    stream?.getTracks().forEach((t) => t.stop());
    message(
      "Microphone unavailable. Upload a voice note or type instead.",
      true,
    );
  }
};
$("review").onclick = $("dockReview").onclick = review;
function review() {
  if (dupes().length) return compare(true);
  const q = quote(state, rates);
  open("Review order");
  el("span", "READY TO PRINT", "stamp", el("div", "", "center"));
  const summary = el("div", "", "summary");
  el(
    "h3",
    money(q.sum) + " · " + q.sheets + (q.sheets === 1 ? " sheet" : " sheets"),
    "",
    summary,
  );
  el(
    "p",
    [
      state.pages.length +
        (state.pages.length === 1 ? " page" : " pages") +
        " per copy",
      "A4 portrait",
      state.copies + (state.copies === 1 ? " copy" : " copies"),
      state.duplex ? "Double-sided" : "Single-sided",
      state.binding === "none" ? "No binding" : state.binding + " binding",
    ].join(" · "),
    "",
    summary,
  );
  el(
    "p",
    "The PDF contains one A4 set. Choose " +
      state.copies +
      (state.copies === 1 ? " copy" : " copies") +
      " and " +
      (state.duplex
        ? "double-sided printing (long edge). Keep blank pages."
        : "single-sided printing.") +
      " Nothing is sent to a printer automatically.",
  );
  const details = el("details");
  el("summary", "Printing instructions", "", details);
  el("div", ticket(state), "receipt", details);
  button(
    "Download print PDF",
    () => {
      modal.close();
      busy("Preparing PDF…", async () => {
        await downloadPDF(state, (text) => {
          $("work").textContent = text;
        });
        message("PDF prepared. Download the job ticket from Review & export.");
      });
    },
    "primary wide",
  );
  button("Print quote / Save as PDF", printQuote, "wide");
  button(
    "Save job ticket (.txt)",
    () =>
      save(
        new Blob([ticket(state)], { type: "text/plain" }),
        "PrintReady-ticket.txt",
      ),
    "wide",
  );
  button("Preview sheets", () => $("sheets").click(), "wide");
  if (!connected()) {
    el(
      "p",
      "For spoken estimates and translated quotes, open Quick commands in Customer order and connect Sarvam.",
      "hint",
    );
    return;
  }
  let label = el("label", "Spoken estimate & quote language"),
    lang = el("select", "", "", label);
  languageOptions(lang);
  lang.value = customer.value;
  translateQuote(lang);
  let player = el("audio");
  player.controls = true;
  player.hidden = true;
  player.style.width = "100%";
  let status = el("p", "", "hint");
  status.setAttribute("role", "status");
  function clearVoice() {
    player.pause();
    player.hidden = true;
    player.removeAttribute("src");
    status.textContent = "";
  }
  modal.addEventListener("close", clearVoice, { once: true });
  lang.onchange = () => {
    customer.value = lang.value;
    $("instruction").lang = htmlLanguage(lang.value);
    $("instruction").placeholder = languages[lang.value].sample;
    clearVoice();
    updateVoice();
  };
  const speak = button(
    "Read estimate aloud",
    async (e) => {
      const b = e.currentTarget;
      b.disabled = lang.disabled = true;
      $("error").textContent = "";
      status.textContent = "Preparing audio…";
      try {
        const j = await api("speak", {
          text: spokenQuote(state, quote(state, rates), lang.value),
          language: lang.value,
        });
        if (!modal.open || !b.isConnected) return;
        player.src = "data:audio/wav;base64," + j.audio;
        player.hidden = false;
        status.textContent = j.warning
          ? "Check the audio against the written estimate."
          : "";
        try {
          await player.play();
        } catch {
          status.textContent = "Tap play to hear your estimate.";
        }
      } catch (e) {
        if (b.isConnected && modal.open) {
          status.textContent = "";
          err(e);
        }
      } finally {
        b.disabled = lang.disabled = false;
      }
    },
    "wide",
  );
  function updateVoice() {
    speak.hidden = !["en-IN", "hi-IN", "mr-IN"].includes(lang.value);
    if (speak.hidden)
      status.textContent =
        "Choose Translate quote first to hear the translated version.";
  }
  updateVoice();
}
start(true);
$("boot").hidden = true;

// Only carry an explicitly confirmed sample decision into a fresh desk.
const decision = new URLSearchParams(location.search).get("sample");
if (decision === "remove" || decision === "keep") {
  const plan = quick(example);
  if (decision === "remove") plan.order.pop();
  commit({
    ...apply(state, plan),
    kept: decision === "keep" ? [state.pages[2].id, state.pages[5].id] : [],
  });
}
