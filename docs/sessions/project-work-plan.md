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
| 2 | Challenge the plan, then break it into numbered sessions | no | 2026-11-19 |

### Session 1 — Author or import the solution plan

**Releasable: no.**

Import the operator-approved brief (docs/planning/brief.md, drawn from D:\Projects\chromatic-notation-trainer-plan.md) as docs/planning/solution-plan.md: the objective a reader can act on; the Production split the operator already answered in brief section 2 (three static handoffs, no API tier, no database, progress on the device only); the Handoff artifacts with the standard command for each (eas build and npx expo export --platform web for the app, node packages/packs/build.mjs for the packs, tools/build-bank.mjs for the sound banks); the three modules of one npm workspace (packages/core, packages/packs, apps/trainer) with each one's responsibility, contract (inputs, guarantees, failure), dependency direction (app -> core, packs -> core), the reason for each cut and the cuts deferred; how each module is a project (an npm workspace package listed in the root package.json workspaces, reaching core through a workspace dependency); and the vertical slices V0-V7 with their deliverables and demos, each scoped to a handful of sessions, plus the operator's open points.

### Session 2 — Challenge the plan, then break it into numbered sessions

**Releasable: no.**

Challenge the cuts of docs/planning/solution-plan.md and record the answers in its rationale: for each module (packages/core, packages/packs, apps/trainer) whether it should exist now, whether its contract is a promise a named suite or test can prove, and whether the dependency direction hides the decisions most likely to change (the Configurator schema behind the typed Notation, the audio library behind AudioPort, the curriculum as data); decide each deferred cut (audio package, tools/ as a package, curriculum/songs/instruments as packages, a server) or say why it stays deferred; say how the core is consumed (as TypeScript source, no build step) and which architecture test the skeleton adds; and say when each open operator point blocks. Then append numbered sessions to docs/sessions/session-plan.md: session 3 the skeleton (workspace, packages, suites core-unit and app-check, architecture test, README), session 4 the packaging session (git archive pack, no push, checked by dabbler packaging --rehearse), sessions 5-6 the rest of V0 ending in Demo 1 and feedback, session 7 a plan session revising V1 from that feedback, sessions 8-12 V1 in full ending in Demo 2, and session 13 a plan session that writes V2's sessions from Demo 2's feedback; V2-V7 and the proposed release 1.0.0 are kept as unnumbered slice headings with a scope line and their demo, as the brief directs.
