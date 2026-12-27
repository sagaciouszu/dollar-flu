#!/usr/bin/env node
/**
 * prose-llm-check.mjs
 *
 * On-demand prose quality gate.
 *
 * Usage:
 *   node scripts/prose-llm-check.mjs                 # check all event + archive bodies
 *   node scripts/prose-llm-check.mjs --limit 5       # check the first 5 bodies
 *   node scripts/prose-llm-check.mjs --file src/sim/events/spine.ts  # check one file
 *
 * Requires: FreeLLMAPI running at 127.0.0.1:3001, key at ~/.config/opencode/freellmapi.key
 *
 * Output: one line per body — PASS or ISSUES (with the LLM's notes).
 */

import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";

const API_BASE = process.env.FREE_LLM_API_BASE ?? "http://127.0.0.1:3001/v1";
const KEY_FILE =
  process.env.FREE_LLM_API_KEY_FILE ?? join(homedir(), ".config/opencode/freellmapi.key");
const MODEL = process.env.FREE_LLM_PROSE_MODEL ?? "auto:horror-prose";

// --- Parse args -----------------------------------------------------------
const argv = process.argv.slice(2);
function arg(name, defaultVal = undefined) {
  const i = argv.indexOf(name);
  return i !== -1 ? argv[i + 1] : defaultVal;
}

const limitRaw = arg("--limit");
const limit = limitRaw ? parseInt(limitRaw, 10) : Infinity;
const singleFile = arg("--file");

// --- Read API key ---------------------------------------------------------
if (!existsSync(KEY_FILE)) {
  console.error(`Key file not found: ${KEY_FILE}`);
  process.exit(1);
}
const apiKey = readFileSync(KEY_FILE, "utf8").trim();

// --- Read voice-bible -----------------------------------------------------
const voiceBible = readFileSync(join(process.cwd(), "docs/voice-bible.md"), "utf8");
const proseMarks = existsSync(join(process.cwd(), "docs/prose-marks.md"))
  ? readFileSync(join(process.cwd(), "docs/prose-marks.md"), "utf8")
  : "";

const SYSTEM_PROMPT = `
You are a prose quality gate for the game Dollar Flu.
You evaluate a single in-fiction text body against the rules below.

== VOICE BIBLE ==
${voiceBible}

${
  proseMarks
    ? `== PROSE MARKS ==
${proseMarks}`
    : ""
}

== TASK ==
Evaluate the body given in the user message.
Respond with exactly one of:

PASS
— if the body obeys every rule.

ISSUES: <list>
— if any rule is broken. For each issue, write:
  [rule-id] <one-sentence description of the violation>

Rule IDs to use:
  R-REGISTER    register drift (e.g. analyst voice in an ISAC body)
  R-VOICED     exclamation mark or "suddenly" or authorial interference
  R-TAUTOLOGY   redundant "X is X" or "the fact that" patterns
  R-KNOWLEDGE  body reveals information the speaker could not yet know
  R-ECONOMY    body is over-verbose; a shorter sentence says the same thing
  R-MARKS      inline mark used where it should not be, or missing where needed
  R-UNITY      body reads as two or more disconnected thoughts
`;

// --- Extract body strings from a TS file --------------------------------
/**
 * Extracts body: "..." string literals from a TypeScript source file.
 * Handles both single-quoted and double-quoted literals, and multi-line
 * template literals are not used in this codebase.
 */
function extractBodies(source) {
  const results = [];
  // Match: body: "..."  (non-greedy, stops at unescaped closing quote)
  const re = /body:\s*"((?:[^"\\]|\\.)*)"/g;
  let match;
  while ((match = re.exec(source)) !== null) {
    results.push(match[1].replace(/\\"/g, '"'));
  }
  return results;
}

// --- Collect bodies to check ----------------------------------------------
let bodies = [];

if (singleFile) {
  const source = readFileSync(join(process.cwd(), singleFile), "utf8");
  bodies = extractBodies(source).map((body, i) => ({
    id: `${singleFile}:#${i + 1}`,
    body,
    register: "",
  }));
} else {
  // Check all event families and archive files
  const eventFiles = [
    "src/sim/events/spine.ts",
    "src/sim/events/mirror.ts",
    "src/sim/events/ambient.ts",
    "src/sim/events/decisions.ts",
    "src/sim/events/dark-zone.ts",
    "src/sim/events/utilities.ts",
  ];
  const archiveFiles = [
    "src/sim/model/archive/01-bank-notes.ts",
    "src/sim/model/archive/02-seal.ts",
    "src/sim/model/archive/03-dark-zone.ts",
    "src/sim/model/archive/04-collapse.ts",
    "src/sim/model/archive/05-response.ts",
    "src/sim/model/archive/06-aftermath.ts",
  ];
  for (const file of [...eventFiles, ...archiveFiles]) {
    if (!existsSync(join(process.cwd(), file))) continue;
    const source = readFileSync(join(process.cwd(), file), "utf8");
    for (const body of extractBodies(source)) {
      bodies.push({ id: file, body, register: "" });
    }
  }
}

bodies = bodies.slice(0, limit);

if (bodies.length === 0) {
  console.log("No bodies found to check.");
  process.exit(0);
}

console.log(`Checking ${bodies.length} body(ies) via ${MODEL} …\n`);

// --- Call the API for each body ------------------------------------------
async function checkBody(item) {
  const response = await fetch(`${API_BASE}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: MODEL,
      temperature: 0,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: item.body },
      ],
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    return { id: item.id, status: "ERROR", detail: `${response.status}: ${text.slice(0, 200)}` };
  }

  const data = await response.json();
  const reply = data.choices?.[0]?.message?.content ?? "(no reply)";
  const isPass = reply.trim().toUpperCase().startsWith("PASS");
  return {
    id: item.id,
    status: isPass ? "PASS" : "ISSUES",
    detail: reply.trim(),
  };
}

// Run sequentially to avoid rate-limiting the free API
const results = [];
for (const item of bodies) {
  process.stdout.write(`  ${item.id.slice(0, 50).padEnd(50)} … `);
  const result = await checkBody(item);
  process.stdout.write(
    `${result.status.padEnd(6)} ${result.status === "ISSUES" ? result.detail.slice(0, 120) : ""}\n`,
  );
  results.push(result);
}

// --- Summary -------------------------------------------------------------
const passCount = results.filter((r) => r.status === "PASS").length;
const issueCount = results.filter((r) => r.status === "ISSUES").length;
const errorCount = results.filter((r) => r.status === "ERROR").length;

console.log(
  `\n— ${passCount} pass, ${issueCount} issues, ${errorCount} errors (of ${results.length}) —`,
);

// Print full issue details at the end
const issues = results.filter((r) => r.status === "ISSUES" || r.status === "ERROR");
if (issues.length > 0) {
  console.log("\nDetail:");
  for (const r of issues) {
    console.log(`\n  ${r.id}`);
    console.log(`    ${r.detail}`);
  }
}

process.exit(issueCount > 0 || errorCount > 0 ? 1 : 0);
