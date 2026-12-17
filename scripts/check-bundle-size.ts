/**
 * Bundle budget: fails when the main chunk grows past the agreed ceiling.
 *
 * Run: ~/.bun/bin/bun run scripts/check-bundle-size.ts (after bun run build)
 * This is a gate: it exits non-zero when the budget is exceeded.
 */
import { readdirSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { readFileSync } from "node:fs";

const RAW_BUDGET_KB = 2050;
const GZIP_BUDGET_KB = 660;

const main = readdirSync("dist/assets").find((file) => /^index-.*\.js$/.test(file));
if (!main) {
  console.error("no main chunk in dist/assets: run bun run build first");
  process.exit(1);
}
const path = "dist/assets/" + main;
const rawKb = statSync(path).size / 1024;
const gzipKb = gzipSync(readFileSync(path)).length / 1024;
const report = `main chunk ${main}: ${rawKb.toFixed(1)} kB raw (${gzipKb.toFixed(1)} kB gzip), budget ${RAW_BUDGET_KB} / ${GZIP_BUDGET_KB}`;
if (rawKb > RAW_BUDGET_KB || gzipKb > GZIP_BUDGET_KB) {
  console.error(report + " - over budget");
  process.exit(1);
}
console.log(report + " - within budget");
