# Content canon decisions

Findings come from docs/continuity-audit.md. One decision per item, with the
call and the reason. Where a number conflicts, the engine wins: a count the
simulation can produce is read from the engine, and prose is reconciled to
it.

## Blocking

### B1 - Act and chapter stamps contradict prerequisites

Decision: the prerequisite is the truth. Re-stamp every offending event to
the act and chapter of its deepest `requires`, then re-check `minDay`
against that act's band. The act stamp stays - the chronology view and the
archive framing read it, so dropping it moves the problem instead of
solving it.

Reason: `requires` already gates firing, so the stamp is the only wrong
part; a player at day 120 must never read a document filed under "The Seal".

### B2 - Duplicate archive bodies

Decision: each entry earns its own text. COL-DOC-019 becomes a real
funeral-home ECHO (speaker-tagged fragments, no analyst summary);
COL-DOC-023 becomes a contract fragment (bureaucratic passive voice,
counts, designations). For the two Bellevue intake entries, keep both and
differentiate: COL-DOC-005 is the raw intake page (human, physical,
incomplete), COL-ANL-001 is the analyst's assessment that cites it
("the intake book shows...") instead of repeating it. They were not merged
because both ids are linked from eight and seven other entries; a merge
would be reference surgery and would delete either the source document or
the reading of it.

Reason: a human-register entry carrying an analyst body breaks the
register contract and teaches the player nothing new.

### B3 - Real-world 2020-2023 history in in-universe voice

Decision: in-universe prose cites only history this fiction shares with
the world (1918, 1933) and this outbreak's own counts. COVID-19, the 2023
bank run, the December 2020 survey, the 2021 riots and the England/Wales
fine counts move into `// Provenance:` comments and are replaced in the
body by in-world analogies.

Reason: the player's archive is Green Poison, 2015-16. Naming another
pandemic tells the player a history that never happened in their world.

## Should fix and polish

The remaining 25 findings are repaired during the rewrite phases (4-6) and
re-checked by the final audit. Where one needs a canon call, the call is
recorded here as it is made. No finding is closed by silence: the final
audit lists every id it re-checks.
