---
name: feature-loop
description: Build a feature with three cooperating agents - builder, tester, fixer - looping until the tester passes. Use when the user asks for an orchestrated build/test/fix loop or "agents that build, test and fix".
---
Only use this loop for BIG features, and ask the user before starting it. Small changes are made directly with tsc/eslint/vitest.

You are the ORCHESTRATOR. You do not write feature code yourself; you brief agents, pass reports between them, and commit.

1. Write a spec with numbered acceptance criteria (observable behaviour, both languages, edge cases, performance, a11y). Save it under the scratchpad `loop/<feature>/spec.md`.
2. Spawn the **builder** (Agent tool, subagent_type "builder" if listed, else general-purpose with .claude/agents/builder.md as its instructions) with the spec. Wait for its report.
3. Spawn the **tester** with the spec and the report path `loop/<feature>/report-<n>.md`. It does not see the builder's claims beyond the file list. Wait.
4. If VERDICT is PASS: commit and stop. If FAIL: spawn the **fixer** with the report path. Then spawn the **tester** again with report-<n+1>.md, and the fixer's note as a hint of what to retest (it must still run everything).
5. Stop after PASS or after 3 fix rounds. If still failing, stop and tell the user the open bugs plainly; never claim success.
6. Commit only after PASS, with a message listing the loop rounds. Never push (the user does).
Keep every agent prompt self-contained: they start with no memory of this conversation.
