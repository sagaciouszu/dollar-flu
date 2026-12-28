#!/usr/bin/env node
/**
 * prose-llm-check.mjs
 *
 * Layer 2 of the two-layer prose voice gate. On-demand, NOT in CI.
 *
 * Usage:
 *   node scripts/prose-llm-check.mjs                 # check all event + archive bodies
 *   node scripts/prose-llm-check.mjs --limit 5       # check the first 5 bodies
 *   node scripts/prose-llm-check.mjs --file src/sim/events/spine.ts
 *   node scripts/prose-llm-check.mjs --dry           # list extracted bodies, no API calls
 *   node scripts/prose-llm-check.mjs --skip 250      # resume: skip the first 250 bodies
 *
 * Requires: FreeLLMAPI running at 127.0.0.1:3001, key at ~/.config/opencode/freellmapi.key
 *
 * Output: one line per body — PASS or ISSUES (with the LLM's notes).
 * Exit code: 0 when nothing flagged, 1 when any issue or error.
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
const skipRaw = arg("--skip");
const skip = skipRaw ? parseInt(skipRaw, 10) : 0;
const dry = argv.includes("--dry");

// --- Read API key ---------------------------------------------------------
if (!dry) {
  if (!existsSync(KEY_FILE)) {
    console.error(`Key file not found: ${KEY_FILE}`);
    process.exit(1);
  }
}
const apiKey = dry ? "" : readFileSync(KEY_FILE, "utf8").trim();

// --- Voice material for the system prompt --------------------------------
const voiceBible = readFileSync(join(process.cwd(), "docs/voice-bible.md"), "utf8");
const proseMarks = existsSync(join(process.cwd(), "docs/prose-marks.md"))
  ? readFileSync(join(process.cwd(), "docs/prose-marks.md"), "utf8")
  : "";

const SYSTEM_PROMPT = [
  "You are a prose quality gate for the game Dollar Flu.",
  "You evaluate ONE in-fiction text body against the rules below.",
  "",
  "== REGISTERS ==",
  "The user message declares which register this body belongs to: isac, analyst, or human.",
  "- isac — machine status/detection/identification voice. Third person, declarative, procedural. No first person, no contractions.",
  "- analyst — SHD assessment and directive voice. Clinical, states confidence and unknowns. Not first person.",
  "- human — human document registers (transcripts, posted notices, letters, logs, diaries). First person is a correct form of the human register; a posted notice may be third person and still be human.",
  "",
  "R-REGISTER means the body's voice contradicts its DECLARED register:",
  "- First person in a body declared human is correct. Never flag first person in a human body as register drift.",
  "- First person in a body declared isac or analyst is a violation.",
  "- Prose that clearly belongs to a different register than the declared one (for example hedged, confidence-marked analyst prose inside an isac body) is a violation.",
  "",
  "== EXAMPLE MARKERS, NOT TEMPLATES ==",
  "The voice bible's 'Recommend:', 'Unknown:', 'Confidence:', and 'STATUS_XXX' syntaxes are EXAMPLES of how a register sounds, not required formats. Do NOT flag a body because it lacks such markers: an analyst body that states a projection, notes its own uncertainty in its own words, and issues a directive is a correct analyst body even without the literal words 'Recommend:' or 'Unknown:'. Judge register by voice (clinical, declarative, who-knows-what), not by keyword presence.",
  "",
  "ISAC is strictly a status/detection/identification register: if an isac body issues an imperative directive ('do not ...', 'wait until ...', 'hold ...'), that is a legitimate R-REGISTER finding. Analyst bodies may issue directives; ISAC may not.",
  "",
  "== VALUE PLACEHOLDERS ==",
  "Some bodies contain [N] where a runtime numeric value is substituted at game time. Read [N] as a number. Do not flag the token itself, nor a sentence that depends on it, nor treat it as an inline mark.",
  "",
  "== VOICE BIBLE ==",
  voiceBible,
  "",
  "== PROSE MARKS ==",
  proseMarks,
  "",
  "== TASK ==",
  "Evaluate the body given in the user message: the declared register first, then the body between the --- lines.",
  "Your reply's FIRST LINE must be exactly PASS or exactly ISSUES — no preamble, no restating the register.",
  "",
  "PASS",
  "— if the body obeys every rule for its declared register. Nothing after PASS.",
  "",
  "ISSUES",
  "— if any rule is broken. After the ISSUES line, one line per issue:",
  "  [rule-id] <one-sentence description of the violation>",
  "",
  "Rule IDs to use:",
  "  R-REGISTER   body's voice contradicts its declared register",
  '  R-VOICED     exclamation mark, "suddenly", or authorial interference — a voice that belongs to the author, not the speaker',
  "  R-TAUTOLOGY   redundant 'X is X' or 'the fact that' constructions that say the same thing twice",
  "  R-KNOWLEDGE  body reveals information the speaker could not yet know at this point",
  "  R-ECONOMY    body is over-verbose; a shorter sentence says the same thing",
  "  R-MARKS      inline mark used where it should not be, or missing where the register needs it",
  "  R-UNITY      body reads as two or more disconnected thoughts",
  "",
  'R-UNITY is NOT a violation when the multi-part structure is the register\'s own form: the analyst register is assessment, directive, then explicit unknown (an "Unknown:" line), and that progression is unified by design. Flag R-UNITY only for thoughts with no connective tissue.',
].join("\n");

// --- Extract body strings from a TS file ----------------------------------
/**
 * Extracts body literals from TypeScript source, tracking the register of
 * each one. A body is `body: "..."`, `body: '...'`, or a multi-line
 * backtick literal; its register is the most recent `voice:` or `register:`
 * field declared above it in the file.
 *
 * Backtick bodies interpolate runtime values with ${...}; each such
 * expression is replaced with the [N] placeholder so the gate judges the
 * prose, not the code.
 */
function extractBodies(source) {
  const items = [];
  const regs = [];
  const reReg = /\b(voice|register):\s*["'](isac|analyst|human)["']/g;
  let m;
  while ((m = reReg.exec(source)) !== null) regs.push({ index: m.index, value: m[2] });

  const reBody = /\bbody:\s*/g;
  while ((m = reBody.exec(source)) !== null) {
    let p = m.index + m[0].length;
    while (p < source.length && /\s/.test(source[p])) p++;
    const opener = source[p];
    if (opener !== '"' && opener !== "'" && opener !== "`") continue;

    // Read the literal, decoding escape sequences.
    let out = "";
    let i = p + 1;
    while (i < source.length) {
      const ch = source[i];
      if (ch === "\\") {
        const n = source[i + 1];
        if (n === "n") out += "\n";
        else if (n === "t") out += "\t";
        else if (n === opener) out += opener;
        else if (n === "\\") out += "\\";
        else if (n === "u") {
          out += String.fromCharCode(parseInt(source.slice(i + 2, i + 6), 16));
          i += 4;
        } else if (n === undefined) {
          out += "\\";
          break;
        } else out += n;
        i += 2;
        continue;
      }
      if (ch === opener) {
        i++;
        break;
      }
      out += ch;
      i++;
    }

    if (opener === "`") out = replaceInterpolations(out);

    let register = "";
    for (const r of regs) {
      if (r.index < m.index) register = r.value;
      else break;
    }
    items.push({ register, body: out });
  }
  return items;
}

// Replace every ${...} expression (with balanced braces) with [N].
function replaceInterpolations(text) {
  let out = "";
  let i = 0;
  while (i < text.length) {
    if (text[i] === "$" && text[i + 1] === "{") {
      let depth = 1;
      let j = i + 2;
      while (j < text.length && depth > 0) {
        if (text[j] === "{") depth++;
        else if (text[j] === "}") depth--;
        j++;
      }
      out += "[N]";
      i = j;
    } else {
      out += text[i];
      i++;
    }
  }
  return out;
}

// --- Collect bodies to check ----------------------------------------------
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

let bodies = [];
if (singleFile) {
  const source = readFileSync(join(process.cwd(), singleFile), "utf8");
  bodies = extractBodies(source).map((entry, i) => ({
    id: `${singleFile}:#${i + 1}`,
    ...entry,
  }));
} else {
  for (const file of [...eventFiles, ...archiveFiles]) {
    if (!existsSync(join(process.cwd(), file))) continue;
    const source = readFileSync(join(process.cwd(), file), "utf8");
    for (const [i, entry] of extractBodies(source).entries()) {
      bodies.push({ id: `${file}:#${i + 1}`, ...entry });
    }
  }
}

bodies = bodies.slice(skip);
if (limit !== Infinity) bodies = bodies.slice(0, limit);

if (bodies.length === 0) {
  console.log("No bodies found to check.");
  process.exit(0);
}

if (dry) {
  const byReg = {};
  for (const b of bodies) byReg[b.register || "(none)"] = (byReg[b.register || "(none)"] || 0) + 1;
  console.log(
    `Dry run: ${bodies.length} bodies after skip ${skip}. Register distribution: ${JSON.stringify(byReg)}`,
  );
  for (const b of bodies.slice(0, 15)) {
    console.log(`  ${b.id}  [${b.register}]  ${b.body.slice(0, 60).replace(/\n/g, " ")}`);
  }
  process.exit(0);
}

console.log(`\nChecking ${bodies.length} body(ies) via ${MODEL} …\n`);

// --- Call the API for each body ------------------------------------------
function userMessage(item) {
  const lines = [`Register: ${item.register}`, "", "Body to evaluate:", "---", item.body, "---"];
  if (item.body.includes("[N]")) {
    lines.push("");
    lines.push(
      "The token [N] stands for a numeric value computed at runtime. Read it as a number.",
    );
  }
  return lines.join("\n");
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function callOnce(item) {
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
        { role: "user", content: userMessage(item) },
      ],
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    const err = new Error(`${response.status}: ${text.slice(0, 200)}`);
    err.retryable = response.status === 429 || response.status >= 500;
    throw err;
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content ?? "(no reply)";
}

/**
 * Parse the model's verdict. The prompt demands PASS/ISSUES on line 1, but
 * models occasionally add a preamble: fall back to the last line in the reply
 * that is exactly PASS or begins with ISSUES. If none, treat as ISSUES so a
 * human looks at the raw reply instead of a silent false pass.
 */
function parseVerdict(reply) {
  const lines = reply.trim().split("\n");
  const first = lines[0].trim().toUpperCase();
  if (first === "PASS") return { pass: true, parseable: true };
  if (first.startsWith("ISSUES")) return { pass: false, parseable: true };
  const markers = lines
    .map((l) => l.trim().toUpperCase())
    .filter((l) => l === "PASS" || l.startsWith("ISSUES"));
  if (markers.length) return { pass: markers[markers.length - 1] === "PASS", parseable: true };
  return { pass: false, parseable: false };
}

async function checkBody(item) {
  let lastErr;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const reply = await callOnce(item);
      const verdict = parseVerdict(reply);
      return {
        id: item.id,
        register: item.register,
        excerpt: item.body.slice(0, 120).replace(/\n/g, " ⏎ "),
        status: verdict.pass ? "PASS" : "ISSUES",
        detail: verdict.parseable ? reply.trim() : "VERDICT UNPARSEABLE\n" + reply.trim(),
      };
    } catch (e) {
      lastErr = e;
      if (e.retryable && attempt < 3) {
        await sleep(15000 * attempt);
        continue;
      }
      break;
    }
  }
  return {
    id: item.id,
    register: item.register,
    excerpt: item.body.slice(0, 120).replace(/\n/g, " ⏎ "),
    status: "ERROR",
    detail: String(lastErr?.message ?? "unknown error"),
  };
}

// Run sequentially to avoid rate-limiting the free API
const results = [];
for (const item of bodies) {
  process.stdout.write(`  ${item.id.padEnd(48).slice(0, 48)} [${item.register.padEnd(7)}] … `);
  const result = await checkBody(item);
  process.stdout.write(
    `${result.status.padEnd(6)} ${result.status === "ISSUES" ? result.detail.slice(0, 120).replace(/\n/g, " / ") : ""}\n`,
  );
  results.push(result);
}

// --- Summary ---------------------------------------------------------------
const passCount = results.filter((r) => r.status === "PASS").length;
const issueCount = results.filter((r) => r.status === "ISSUES").length;
const errorCount = results.filter((r) => r.status === "ERROR").length;

console.log(
  `\n— ${passCount} pass, ${issueCount} issues, ${errorCount} errors (of ${results.length}) —`,
);

const issues = results.filter((r) => r.status === "ISSUES" || r.status === "ERROR");
if (issues.length > 0) {
  console.log("\nDetail:");
  for (const r of issues) {
    console.log(`\n  ${r.id}  [${r.register}]`);
    console.log(`    body: ${r.excerpt}`);
    console.log(`    ${r.detail}`);
  }
}

process.exit(issueCount > 0 || errorCount > 0 ? 1 : 0);
