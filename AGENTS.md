# Agent Notes

## Project Manager Agent

`docs/agents/project-manager.md` is the standing brief for the agent that _runs_
this project: delegating to children, the gate, the sole-home design law, firing
and re-dispatching subpar work, the free-model budget, canon, owner interface.
Read it when acting as that role or when asked to plan a batch.

## Prose Voice Gate

Two-layer validation for all user-facing prose (event bodies, archive entries).

### Rules live in

- `docs/voice-bible.md` — register definitions, banned patterns, mechanical rules
- `docs/prose-marks.md` — inline mark grammar and when to use each

### Layer 1: deterministic script (CI-safe, fast)

```bash
npx vitest run src/sim/__tests__/prose-voice-lint.test.ts
```
Catches: banned words (`suddenly`, `chaos`), exclamation marks, ISAC bodies containing inline marks.

### Layer 2: LLM judgment (on-demand, not in CI)

```bash
node scripts/prose-llm-check.mjs             # all bodies
node scripts/prose-llm-check.mjs --limit 5   # first 5
node scripts/prose-llm-check.mjs --file src/sim/events/spine.ts
```
Requires: FreeLLMAPI running at 127.0.0.1:3001.
Flags: R-REGISTER, R-VOICED, R-TAUTOLOGY, R-KNOWLEDGE, R-ECONOMY, R-MARKS, R-UNITY.

### When adding new prose

1. Run Layer 1 before committing — must pass.
2. Run Layer 2 on the new file only, spot-check the flagged items.
3. If a flag is a false positive, note it in the commit message.

## Existing Lint Tests

`src/sim/__tests__/content-lint.test.ts` covers mark pairing, glue-to-connector, duplicate body detection.
