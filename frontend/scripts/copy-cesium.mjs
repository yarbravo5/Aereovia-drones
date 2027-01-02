/**
 * Copies Cesium static assets (Workers, Assets, ThirdParty, Widgets) into
 * public/cesium so the dev server and the build can serve them.
 * The destination is gitignored: this script runs before dev/build via
 * the npm scripts defined in package.json.
 */
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const src = path.join(root, "node_modules", "cesium", "Build", "Cesium");
const dest = path.join(root, "public", "cesium");

if (!existsSync(src)) {
  console.error("[copy-cesium] cesium package not found - run npm install first.");
  process.exit(1);
}
rmSync(dest, { recursive: true, force: true });
mkdirSync(dest, { recursive: true });
for (const dir of ["Assets", "Workers", "ThirdParty", "Widgets"]) {
  cpSync(path.join(src, dir), path.join(dest, dir), { recursive: true });
}
console.log("[copy-cesium] static assets copied to public/cesium");