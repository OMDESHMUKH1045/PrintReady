import fs from "node:fs";
const files = ["index.html", "app.mjs", "desk.css", "core.mjs"];
const assets = Object.fromEntries(
  files.map((f) => ["/" + f, fs.readFileSync("src/" + f, "utf8")]),
);
for (const file of ["pdf.min.mjs", "pdf.worker.min.mjs", "LICENSE.txt"]) {
  const path = file === "LICENSE.txt" ? "LICENSE" : "build/" + file;
  assets["/vendor/" + file] = fs.readFileSync(
    "node_modules/pdfjs-dist/" + path,
    "utf8",
  );
}
fs.mkdirSync("worker", { recursive: true });
fs.writeFileSync(
  "worker/index.js",
  "const assets=" +
    JSON.stringify(assets) +
    ";\n" +
    fs.readFileSync("src/server.mjs", "utf8"),
);
