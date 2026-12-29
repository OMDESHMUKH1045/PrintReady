import { createHash } from "node:crypto";
import { languages } from "../src/languages.mjs";
import fs from "node:fs";
const files = [
  "landing.html",
  "demo.html",
  "landing.css",
  "landing.mjs",
  "print.mjs",
  "OFL.txt",
  "index.html",
  "app.mjs",
  "desk.css",
  "core.mjs",
  "clarify.mjs",
  "languages.mjs",
];
const assets = Object.fromEntries(
  files.map((f) => ["/" + f, fs.readFileSync("src/" + f, "utf8")]),
);
// Give the desk and all of its relative module imports a common build URL.
// A deployment must not mix an older cached module with new markup.
const revision = createHash("sha256")
  .update(JSON.stringify(assets))
  .digest("hex")
  .slice(0, 16);
for (const path of ["/index.html", "/landing.html", "/demo.html"]) {
  assets[path] = assets[path].replace(
    /(src|href)="\/([a-z]+\.(?:mjs|css))"/g,
    '$1="/build/' + revision + '/$2"',
  );
}
for (const file of ["pdf.min.mjs", "pdf.worker.min.mjs", "LICENSE.txt"]) {
  const path = file === "LICENSE.txt" ? "LICENSE" : "build/" + file;
  assets["/vendor/" + file] = fs.readFileSync(
    "node_modules/pdfjs-dist/" + path,
    "utf8",
  );
}
// Decoders for scanned PDFs. Binary files travel as base64 inside the bundle.
const wasm = "node_modules/pdfjs-dist/wasm/";
const binaries = {};
for (const name of ["pune.webp", "inter-bold.ttf"])
  binaries["/" + name] = fs.readFileSync("src/" + name, "base64");
for (const file of ["jbig2.wasm", "openjpeg.wasm", "qcms_bg.wasm"])
  binaries["/vendor/" + file] = fs.readFileSync(wasm + file, "base64");
for (const file of [
  "LICENSE_JBIG2",
  "LICENSE_OPENJPEG",
  "LICENSE_QCMS",
  "LICENSE_PDFJS_JBIG2",
  "LICENSE_PDFJS_OPENJPEG",
  "LICENSE_PDFJS_QCMS",
])
  assets["/vendor/" + file + ".txt"] = fs.readFileSync(wasm + file, "utf8");
fs.mkdirSync("worker", { recursive: true });
fs.writeFileSync(
  "worker/index.js",
  "const assets=" +
    JSON.stringify(assets) +
    ";\nconst binaries=" +
    JSON.stringify(binaries) +
    ";\n" +
    "const confirmations=" +
    JSON.stringify(
      Object.fromEntries(
        Object.entries(languages)
          .filter(([code]) => code !== "en-IN")
          .map(([code, l]) => [code, l.confirmation]),
      ),
    ) +
    ";\n" +
    // Workers accept only handlers and classes as named exports.
    fs
      .readFileSync("src/guard.mjs", "utf8")
      .replace(/^export (?!class )/gm, "") +
    fs.readFileSync("src/server.mjs", "utf8"),
);
