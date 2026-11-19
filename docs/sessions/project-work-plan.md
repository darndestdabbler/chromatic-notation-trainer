# Project work plan — sessions

**Written by `dabbler` as a fold of `activity-log.json`.**
Hand edits are overwritten by the next append. The record is the log;
this page is one view of it.

---

## Sessions

The numbered sessions are declared from `session-plan.md`; each one's task is what its own plan step declared.

| # | Session | Releasable | Declared |
| ---: | --- | --- | --- |
| 1 | Author or import the solution plan | no | 2026-11-19 |
| 2 | Challenge the plan, then break it into numbered sessions | — | not declared |

### Session 1 — Author or import the solution plan

**Releasable: no.**

Import the operator-approved brief (docs/planning/brief.md, drawn from D:\Projects\chromatic-notation-trainer-plan.md) as docs/planning/solution-plan.md: the objective a reader can act on; the Production split the operator already answered in brief section 2 (three static handoffs, no API tier, no database, progress on the device only); the Handoff artifacts with the standard command for each (eas build and npx expo export --platform web for the app, node packages/packs/build.mjs for the packs, tools/build-bank.mjs for the sound banks); the three modules of one npm workspace (packages/core, packages/packs, apps/trainer) with each one's responsibility, contract (inputs, guarantees, failure), dependency direction (app -> core, packs -> core), the reason for each cut and the cuts deferred; how each module is a project (an npm workspace package listed in the root package.json workspaces, reaching core through a workspace dependency); and the vertical slices V0-V7 with their deliverables and demos, each scoped to a handful of sessions, plus the operator's open points.
