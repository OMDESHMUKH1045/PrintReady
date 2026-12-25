// Checks that relative links and heading anchors in Markdown files resolve.
// External URLs are not requested, so this works offline.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, normalize } from "node:path";

const skip = /^(node_modules|worker|dist|\.git)([\\/]|$)/;
const files = readdirSync(".", { recursive: true }).filter(
  (f) => f.endsWith(".md") && !skip.test(f),
);
const prose = (file) =>
  readFileSync(file, "utf8").replace(/^```[\s\S]*?^```/gm, "");
const slug = (heading) =>
  heading
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[`*]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .replace(/\s/g, "-");
const anchors = (file) =>
  new Set(
    [...prose(file).matchAll(/^#{1,6}\s+(.+)$/gm)].map((m) => slug(m[1])),
  );

let checked = 0;
const broken = [];
for (const file of files) {
  const links = prose(file).matchAll(
    /\]\(([^)\s]+)(?:\s+"[^"]*")?\)|(?:href|src|srcset)="([^"]+)"/g,
  );
  for (const [, inline, attribute] of links) {
    const target = inline || attribute;
    if (/^[a-z][a-z+.-]*:/i.test(target)) continue;
    checked++;
    const [path, anchor] = target.split("#");
    const resolved = path ? normalize(join(dirname(file), path)) : file;
    if (!existsSync(resolved)) broken.push(`${file}: missing ${target}`);
    else if (
      anchor &&
      resolved.endsWith(".md") &&
      !anchors(resolved).has(anchor)
    )
      broken.push(`${file}: no heading for ${target}`);
  }
}
if (broken.length) {
  console.error(broken.join("\n"));
  process.exit(1);
}
console.log(
  `${checked} internal links in ${files.length} Markdown files resolve`,
);
