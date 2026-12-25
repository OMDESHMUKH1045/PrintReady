// Syntax-checks every module without running it.
import { readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
for (const dir of ["src", "scripts", "tests"])
  for (const file of readdirSync(dir, { recursive: true }))
    if (file.endsWith(".mjs"))
      execFileSync(process.execPath, ["--check", join(dir, file)], {
        stdio: "inherit",
      });
