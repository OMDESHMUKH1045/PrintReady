export const fresh = () => ({
  pages: [],
  duplex: true,
  copies: 1,
  binding: "none",
});
// A null side keeps the next front cover aligned and never incurs an ink charge.
export function layout(s) {
  const a = [];
  for (const p of s.pages) {
    if (s.duplex && p.front && a.length % 2) a.push(null);
    a.push(p);
  }
  if (s.duplex && a.length % 2) a.push(null);
  return a;
}
export function quote(s, r) {
  const c = s.pages.filter((p) => p.colour).length * s.copies,
    b = s.pages.length * s.copies - c;
  const sides = layout(s).length;
  return {
    colour: c,
    mono: b,
    blank: (sides - s.pages.length) * s.copies,
    sheets: (sides * s.copies) / (s.duplex ? 2 : 1),
    sum:
      Math.round(
        (c * r.colour +
          b * r.mono +
          (s.pages.length ? r[s.binding] * s.copies : 0)) *
          100,
      ) / 100,
  };
}
export function parseRange(str, n) {
  let out = [];
  for (let part of str.split(",")) {
    let m = part.trim().match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/);
    if (!m) throw Error("Use page numbers like 1, 3-5.");
    let a = +m[1],
      b = +(m[2] || a);
    if (a < 1 || b > n || b < a)
      throw Error("Check your range. This job has " + n + " pages.");
    for (let i = a; i <= b; i++) if (!out.includes(i)) out.push(i);
  }
  return out;
}
export function apply(s, p) {
  if (!p || !Array.isArray(p.questions))
    throw Error("Invalid plan. Retry or edit manually.");
  if (p.needs !== undefined && (!Array.isArray(p.needs) || p.needs.length))
    throw Error("Resolve the open print settings before applying.");
  if (p.questions.length) throw Error(p.questions.map(String).join(" "));
  const ok = (a) =>
    Array.isArray(a) &&
    a.every((i) => Number.isInteger(i) && i > 0 && i <= s.pages.length) &&
    new Set(a).size === a.length;
  if (
    !ok(p.order) ||
    !p.order.length ||
    ![p.front, p.colour, p.rotate].every(
      (a) => ok(a) && a.every((i) => p.order.includes(i)),
    ) ||
    typeof p.duplex !== "boolean" ||
    !Number.isInteger(p.copies) ||
    p.copies < 1 ||
    p.copies > 99 ||
    !["spiral", "none", "staple"].includes(p.binding)
  )
    throw Error("Invalid settings or page numbers. Check the order and retry.");
  return {
    pages: p.order.map((i) => {
      let page = s.pages[i - 1];
      return {
        ...page,
        front: p.front.includes(i),
        colour: p.colour.includes(i),
        rotation: (page.rotation + (p.rotate.includes(i) ? 90 : 0)) % 360,
      };
    }),
    copies: p.copies,
    binding: p.binding,
    duplex: p.duplex,
  };
}
// Binary PDF with one JPEG per A4 face. Null faces deliberately preserve duplex alignment.
export function makePDF(images) {
  const parts = [],
    offsets = [0];
  let size = 0;
  function add(v) {
    let b = typeof v === "string" ? new TextEncoder().encode(v) : v;
    parts.push(b);
    size += b.length;
  }
  function obj(i, v, bytes) {
    offsets[i] = size;
    add(i + " 0 obj\n" + v);
    if (bytes) {
      add("\nstream\n");
      add(bytes);
      add("\nendstream");
    }
    add("\nendobj\n");
  }
  add("%PDF-1.4\n%âãÏÓ\n");
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(
    2,
    "<< /Type /Pages /Count " +
      images.length +
      " /Kids [" +
      images.map((_, i) => 3 + 3 * i + " 0 R").join(" ") +
      "] >>",
  );
  images.forEach((img, i) => {
    let id = 3 + 3 * i;
    obj(
      id,
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im " +
        (id + 2) +
        " 0 R >> >> /Contents " +
        (id + 1) +
        " 0 R >>",
    );
    let b = new TextEncoder().encode("q 595 0 0 842 0 0 cm /Im Do Q");
    obj(id + 1, "<< /Length " + b.length + " >>", b);
    obj(
      id + 2,
      "<< /Type /XObject /Subtype /Image /Width " +
        img.width +
        " /Height " +
        img.height +
        " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " +
        img.data.length +
        " >>",
      img.data,
    );
  });
  let x = size;
  add("xref\n0 " + offsets.length + "\n0000000000 65535 f \n");
  offsets
    .slice(1)
    .forEach((n) => add(String(n).padStart(10, "0") + " 00000 n \n"));
  add(
    "trailer\n<< /Size " +
      offsets.length +
      " /Root 1 0 R >>\nstartxref\n" +
      x +
      "\n%%EOF",
  );
  return new Blob(parts, { type: "application/pdf" });
}

export function spokenQuote({ copies }, { sheets, colour, mono, sum }, lang) {
  const cost = Number(sum.toFixed(2));
  if (lang === "mr-IN")
    return `प्रतींची संख्या ${copies}. एकूण ${sheets} कागद लागतील. रंगीत छपाई ${colour} बाजूंवर आणि कृष्णधवल छपाई ${mono} बाजूंवर होईल. अंदाजे खर्च ${cost} रुपये.`;
  if (lang === "hi-IN")
    return `कुल ${copies} कॉपी के लिए ${sheets} शीट लगेंगी। ${colour} पन्ने रंगीन और ${mono} पन्ने ब्लैक एंड व्हाइट होंगे। अनुमानित खर्च ${cost} रुपये है।`;
  return `${copies} ${copies === 1 ? "copy" : "copies"} on ${sheets} ${sheets === 1 ? "sheet" : "sheets"}. Colour on ${colour} ${colour === 1 ? "side" : "sides"}, black and white on ${mono} ${mono === 1 ? "side" : "sides"}. Estimated total, ${cost} ${cost === 1 ? "rupee" : "rupees"}.`;
}
