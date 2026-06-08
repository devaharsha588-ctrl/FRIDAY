import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const standalone = path.join(root, ".next", "standalone");

if (!fs.existsSync(standalone)) {
  process.exit(0);
}

const staticSource = path.join(root, ".next", "static");
const staticTarget = path.join(standalone, ".next", "static");
const publicSource = path.join(root, "public");
const publicTarget = path.join(standalone, "public");

fs.rmSync(staticTarget, { recursive: true, force: true });
fs.cpSync(staticSource, staticTarget, { recursive: true });

if (fs.existsSync(publicSource)) {
  fs.rmSync(publicTarget, { recursive: true, force: true });
  fs.cpSync(publicSource, publicTarget, { recursive: true });
}

console.log("Prepared Next standalone output for Electron.");
