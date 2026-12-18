# Content overhaul: continuity, context and voice

The corpus is about 103k words authored over many sessions by different
agents and models. This plan unifies it: one canon, one voice, full context
for the player, and prose that is felt rather than filed.

## What we are making

A bio-thriller simulator dressed as an SHD terminal. The player is the
analyst: they know as little as the characters do. The scenario is an
_event happening_ - a new infection nobody can explain and everyone
underestimates. The tone is frantic but reasoned, clinical but personal.
The SHD is a beacon: competence and care against horror, never swagger.

The prose rule that governs every rewrite: **the puzzle is assembled without
the reference picture.** Details build on a foundation; nothing is spelled
out that a reader could carry themselves; nothing is withheld that a reader
needs to move.

## Voice bible (what changes in the writing)

The existing registers stay (ISAC machine voice, SHD analyst, human
document). What gets added and enforced:

1. **Assume ignorance.** The player knows what the character knows, no
   more. A note that assumes the whole conspiracy is a bug.
2. **Felt, not filed.** Human nature is the subject: fear, denial,
   kindness, greed. Each document should leave one feeling behind.
3. **Frantic but reasoned.** Urgency in the rhythm, care in the numbers.
   Panic is shown, never the prose's own.
4. **Clinical but personal.** The distance of a chart, the warmth of the
   hand that filled it.
5. **Unified feel.** Same scenario, one author, across every file.

## Phases

### Phase 0 - Research and audit (running)

- Dark Zone synthesis from both games, every claim tagged canon / wiki /
  inference (docs/research/dark-zone-synthesis.md).
- Continuity audit of the whole corpus: broken references, timeline,
  missing context, cast and fact conflicts, voice drift per file
  (docs/continuity-audit.md).

### Phase 1 - Canon decisions

From the audit, write docs/content-canon.md: one decision per conflict
(date, cast, count, who knows what when), each with the evidence and the
call. Anything unresolvable stays marked as a conflict.

### Phase 2 - Voice bible

Extend the prose guide with the five rules above and 10 do/don't examples
drawn from the real corpus, so every agent writes to the same target.

### Phase 3 - Orders

Rewrite the order catalogue (src/lib/scenario.ts): every label and
description gets posturing - what it buys, what it costs, what it feels
like to sign. Ids, balance and structure untouched.

### Phase 4 - Events

One file at a time, in dependency order: spine, mirror, ambient,
decisions, utilities, dark zone. For each file: a story map first (what it
must establish, what it may hint), then the rewrite, then a fresh-eyes
review against the voice bible.

### Phase 5 - Archive

Entries follow the lore bible: one entry, one fact or scene; primary
texture over summary; cross-links resolve; no entry resolves the conspiracy.

### Phase 6 - Threads and promises

src/data/threads.ts: promise wording, payoff timing and continuity with
the archive and events.

### Phase 7 - Review

Register lint, prose-register tests, content lint, a second continuity
audit with fresh eyes, and a human read of samples from every file.

### Phase 8 - Ship

Full suite, production build, bundle budget; one commit per phase; push
only on approval.

## Model routing

What is real here: subagents and workflows run on the session's own model
(SubQ Savant), and the FreeLLMAPI server exposes the writing models behind
an MCP tool. The branded names in the OpenCode roster (claude-_, gpt-_,
gemini-*) are auto-routed slots, not those models. A routing check
confirmed it: a "gemini-3.8-flash" subagent could not call tools, and the
"claude" ids route to free models. Do not route by those names.

| Work                                       | Route                                                      |
| ------------------------------------------ | ---------------------------------------------------------- |
| Research, audits, mechanical checks, reads | SubQ Savant (the default)                                  |
| Prose polish of specific passages          | ask_freellmapi with agnes-3.0-flash (MCP)                  |
| Whole-file rewrites                        | SubQ Savant, then an Agnes polish pass per changed passage |

Passage polish through the MCP keeps Agnes where it is real and keeps
whole files in a context that can actually hold them.

A prose-tune sweep on 2026-12-18 attempted 30 prose-tuned models: 6
answered, 24 were blocked by provider errors (paused keys, upstream 502,
two removed models), so the Gemma 31B family, hermes, mythomax and impish
could not be judged. Among those that answered, gemma-4-26b-a4b-it-darksoul
and gemma-4-26b-a4b-it-meromero held the analyst register best; the aion
family leaks its reasoning. Re-run the sweep when the keys recover before
changing any prose routing.

Re-run on 2026-12-18 with 54 prose-tuned candidates and two briefs each
(SHD analyst assessment, human ECHO fragment), scored on length band,
first person, banned markers, exclamation and mark balance: 26 of 108
calls answered, 78 failed on 429 paused keys (2 upstream 5xx, 2 removed
models). Eight models scored 5/5 on both briefs - gemma-4,
gemma-4-26b-a4b-it-chimerax, -darksoul, -meromero, -moonlight, -musica,
mini-magnum-12b-v1.1 - but a saturated key still decides availability,
not prose. Full samples and errors: docs/research/prose-model-sweep-2.md.

## Verification

- Existing gates: vitest, playwright, tsc, biome.
- Content lint: markers balanced, no mark glued to a connector.
- Register tests: the prose register test stays green.
- Continuity: the audit checklist re-run at the end; archive ids resolve.
- Human: samples from every file, read by the user.

## Risks

- Tests that assert exact copy (briefing and lint tests do) must be
  updated with the copy, deliberately.
- Balance must not move: ids, numbers and mechanics stay identical; text
  only.
- Over-writing: the terse register can be lost. The review pass checks
  terseness, not just beauty.
- Cost: 103k words through several passes. Batched per file, with review
  gates, keeps each pass small.
