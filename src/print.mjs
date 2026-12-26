import { layout, makePDF, quote } from "./core.mjs";
let seq = 0;
export const defaultRates = () => ({
  mono: 2,
  colour: 10,
  none: 0,
  staple: 5,
  spiral: 35,
});
export const money = (n) => "₹" + Number(n.toFixed(2)).toLocaleString("en-IN");
export function canvas(w, h) {
  let c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
export function fit(src, w = 1240, rot = 0, mono = false, pad = 0) {
  let c = canvas(w, Math.round((w * 842) / 595)),
    g = c.getContext("2d");
  g.fillStyle = "white";
  g.fillRect(0, 0, w, c.height);
  if (!src) return c;
  let swap = rot % 180 !== 0,
    scale = Math.min(
      (w - 2 * pad) / (swap ? src.height : src.width),
      (c.height - 2 * pad) / (swap ? src.width : src.height),
    );
  g.translate(w / 2, c.height / 2);
  g.rotate((rot * Math.PI) / 180);
  g.drawImage(
    src,
    (-src.width * scale) / 2,
    (-src.height * scale) / 2,
    src.width * scale,
    src.height * scale,
  );
  if (mono) {
    let img = g.getImageData(0, 0, w, c.height),
      a = img.data;
    for (let i = 0; i < a.length; i += 4)
      a[i] =
        a[i + 1] =
        a[i + 2] =
          Math.round(a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11);
    g.putImageData(img, 0, 0);
  }
  return c;
}
export function makePage(src, name, file, num, colour = false) {
  let thumb = fit(src, 280),
    sig = fit(thumb, 76).toDataURL();
  return {
    id: ++seq,
    src,
    thumb,
    sig,
    name,
    file,
    num,
    colour,
    front: false,
    rotation: 0,
  };
}
export function show(p, w = 280) {
  return p
    ? fit(w <= 280 ? p.thumb : p.src, w, p.rotation, !p.colour)
    : fit(null, w);
}
function illustration(i) {
  const c = canvas(1240, 1755),
    g = c.getContext("2d"),
    ink = "#112f36",
    red = "#f66a3e",
    mint = "#88d7b8";
  const rect = (x, y, w, h, color) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };
  function txt(t, x, y, size, color = ink) {
    g.fillStyle = color;
    g.font = "bold " + size + "px Arial";
    g.fillText(t, x, y);
  }
  rect(0, 0, 1240, 1755, i === 0 ? ink : "#fffdf3");
  if (i === 0) {
    txt("URBAN STUDIES     /     PUNE", 90, 145, 40, mint);
    txt("City in", 76, 400, 200, "white");
    txt("Motion", 76, 585, 200, "white");
    g.save();
    g.translate(620, 1155);
    g.rotate(-0.4);
    for (let j = 0; j < 8; j++) {
      g.strokeStyle = j % 2 ? mint : red;
      g.lineWidth = 43;
      g.beginPath();
      g.moveTo(-950, j * 58 - 350);
      g.lineTo(-200, j * 58 - 350);
      g.bezierCurveTo(200, j * 58 - 350, -100, j * 58 + 40, 270, j * 58 + 40);
      g.lineTo(950, j * 58 + 40);
      g.stroke();
    }
    g.restore();
    txt("FIELD REPORT     /     2026", 88, 1660, 42, "white");
  } else if (i === 1) {
    rect(0, 0, 1240, 55, red);
    txt("02   /   FIELD DATA", 80, 185, 44);
    txt("Travel patterns", 75, 355, 133);
    let vals = [3, 5, 8, 4, 6, 7, 4];
    vals.forEach((v, j) => {
      rect(80 + 155 * j, 1050 - v * 72, 119, v * 72, j === 2 ? red : ink);
      txt("MTWTFSS"[j], 118 + 155 * j, 1120, 40);
    });
    txt("Weekly observations", 80, 1290, 66);
    for (let j = 0; j < 6; j++)
      rect(80, 1360 + j * 43, j === 5 ? 710 : 1070, 14, "#a4b7b3");
  } else if (i === 4) {
    rect(50, 50, 1140, 1655, ink);
    rect(66, 66, 1108, 1623, "white");
    txt("FIELD STUDY", 380, 295, 66);
    txt("Certificate", 176, 700, 172);
    txt("OF COMPLETION", 345, 820, 62);
    txt("City in Motion", 260, 1110, 104);
    txt("SAMPLE    •    PUNE", 390, 1470, 44);
  } else {
    txt("PUNE    /    FIELD REPORT", 82, 140, 39);
    rect(82, 191, 1076, 5, ink);
    txt(i === 2 ? "Observations" : "Route analysis", 75, 360, 135);
    for (let k = 0; k < 2; k++) {
      txt(k ? "02   Findings" : "01   Approach", 82, 505 + 600 * k, 57);
      for (let j = 0; j < 9; j++)
        rect(
          82,
          563 + 600 * k + j * 49,
          j === 8 ? 600 : 1060 - (j % 3) * 24,
          16,
          "#778786",
        );
    }
    txt("SAMPLE      /      0" + (i + 1), 80, 1670, 38);
  }
  return c;
}
export function samplePages() {
  const pages = [0, 1, 2, 3, 4].map((i) =>
    makePage(
      illustration(i),
      i === 4 ? "Certificate.png" : "City in Motion.pdf",
      i === 4 ? 2 : 1,
      i === 4 ? 1 : i + 1,
      i === 0,
    ),
  );
  pages.push({
    ...pages[2],
    id: ++seq,
    name: "Scan.jpg",
    file: 3,
    num: 1,
  });
  return pages;
}
export function jobTicket(s, rates) {
  let q = quote(s, rates),
    lines = [
      "PrintReady · A4 portrait",
      s.copies +
        " × " +
        (s.duplex ? "double-sided, long edge" : "single-sided") +
        " · " +
        s.binding +
        " binding",
      q.sheets +
        " sheets total · " +
        q.colour +
        " colour · " +
        q.mono +
        " B&W · " +
        q.blank +
        " blank sides",
      "Total " + money(q.sum),
      "One set in PDF. Set printer copies to " +
        s.copies +
        ". Keep blank pages.",
      "PDF side → original",
    ];
  layout(s).forEach((p, i) =>
    lines.push(
      i +
        1 +
        " · " +
        (p
          ? (p.colour ? "Colour" : "B&W") +
            " · " +
            p.name +
            " p" +
            p.num +
            (p.rotation ? " · " + p.rotation + "°" : "")
          : "Blank"),
    ),
  );
  return lines.join("\n");
}
export function save(blob, name) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 90000);
}
export async function downloadPDF(state, progress = () => {}) {
  let images = [];
  for (let p of layout(state)) {
    progress(
      "Preparing side " + (images.length + 1) + " of " + layout(state).length,
    );
    let c = show(p, 1240),
      jpg = await new Promise((resolve) =>
        c.toBlob(resolve, "image/jpeg", 0.95),
      );
    if (!jpg) throw Error("Export failed. Try fewer pages.");
    images.push({
      width: c.width,
      height: c.height,
      data: new Uint8Array(await jpg.arrayBuffer()),
    });
    c.width = 0;
  }
  save(makePDF(images), "PrintReady-A4.pdf");
}
