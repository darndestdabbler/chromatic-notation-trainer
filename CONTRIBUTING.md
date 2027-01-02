# Contributing to the Chromatic Notation Trainer

Thank you for looking. This page says how to set the trainer up, how to run
and add its tests, how the maintainer would have the work done, and how a
pull request from outside is taken.

- [Where to ask, and where to report](#where-to-ask-and-where-to-report)
- [The license: CC0 1.0](#the-license-cc0-10)
- [Setting up](#setting-up)
- [Running the tests](#running-the-tests)
- [Adding a test](#adding-a-test)
- [How the maintainer would have the work done](#how-the-maintainer-would-have-the-work-done)
- [A pull request from outside](#a-pull-request-from-outside)

## Where to ask, and where to report

- **A question**, or help getting started: open a thread in
  [Discussions](https://github.com/darndestdabbler/chromatic-notation-trainer/discussions).
- **A fault**, or an idea for the trainer: open an
  [issue](https://github.com/darndestdabbler/chromatic-notation-trainer/issues/new/choose).
  A fault says which device, which browser or build, which notation pack, and
  what happened.
- **A security fault**: report it privately, as [`SECURITY.md`](SECURITY.md)
  says, not in a public issue.

Everyone taking part keeps the [Code of Conduct](CODE_OF_CONDUCT.md).

## The license: CC0 1.0

The trainer is dedicated to the public domain under
[CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/)
(see [`LICENSE`](LICENSE)). So:

- **A contribution is given to the public domain.** By opening a pull
  request you dedicate your change under CC0 1.0 as well, and waive your
  copyright in it to the extent the law allows.
- **Anyone may clone the code and build something else from it**, in this
  repository's direction or another, with no permission asked and none
  needed. A fork does not have to come back here.

The sound banks the app plays are under their own licenses, and that is
unaffected: see [*The sounds*](docs/guide/privacy.md#the-sounds) in the guide.

## Setting up

You need git and [Node.js](https://nodejs.org/) 24 or later.

```bash
git clone https://github.com/darndestdabbler/chromatic-notation-trainer.git
cd chromatic-notation-trainer
npm ci
npx playwright install chromium
```

The last line installs the browser that the suite `app-web-uat` drives: once,
and again when Playwright's version changes. Two suites need more, and the
others do not:

- **`packs-build`** reads the Configurator's releases. Clone
  [chromatic-notation-configurator](https://github.com/darndestdabbler/chromatic-notation-configurator)
  beside this repository, in the same parent folder, with its tags (a plain
  `git clone` brings them).
- **`core-oracle`** compares the trainer's drawing with LilyPond's. It needs
  [lilypond-chromatic-notation-base](https://github.com/darndestdabbler/lilypond-chromatic-notation-base)
  cloned beside this repository (or named by `CNB_ENGINE`), LilyPond 2.24.2
  on `PATH`, LilyPond 2.26.0 named by `CNB_LILYPOND_2_26`, and Python 3. You
  do not have to run it: the maintainer does.

To try a change, run `npm run web` for the app in a browser. The
[README](README.md#running-it) has the rest, with the app on an Android phone.

Where things are (the README's [*Layout*](README.md#layout) has every folder):

| Path | What it holds |
|---|---|
| `packages/core` | The core: every rule about music and notation, in TypeScript, with no screen |
| `apps/trainer` | The app: it draws and plays what the core works out |
| `packages/packs` | The packs: the nine notations, built from a Configurator release |
| `tools` | The tools: the commands that check a program or a pack, and this repository's own |
| `site`, `docs/guide` | The site: the example programs, the schemas and the guide |

## Running the tests

The suites are named in [`dabbler.yaml`](dabbler.yaml) under
`testing.suites`, and the [CI workflow](.github/workflows/tests.yml) runs
each of them but `core-oracle`, with the same commands, on every pull request
and every push to `main`. From the root of the repository:

| Suite | What it covers | CI runs it | Command |
|---|---|---|---|
| `core-unit` | The core: music, notation, instruments, the training program and packs | Yes | `npm test -w packages/core` |
| `app-check` | The app's types, its screens and its stores | Yes | `npm run check -w apps/trainer` |
| `app-web-uat` | The web build, used in Chromium as a student uses it | Yes | `npm run uat -w apps/trainer` |
| `core-oracle` | The core's drawing, against the same music engraved by LilyPond | No: the maintainer runs it | `npm run oracle -w packages/core` |
| `packs-build` | The nine packs, built again from the Configurator's release | Yes | `npm run check -w packages/packs` |
| `tools-unit` | The commands in `tools/`, the guide's pages, and this page | Yes | `node --import tsx --test --test-timeout=120000 tools/phone.test.mjs tools/build-guide.test.mjs tools/check-program.test.mjs tools/check-pack.test.mjs tools/make-pack.test.mjs tools/contributing.test.mjs` |

A pull request passes all that CI runs.

## Adding a test

A file's tests are in the test file named after it:

- `packages/core/src/music/abc.ts` is tested by
  `packages/core/test/music/abc.test.ts`: the core's `test` folder follows
  its `src`.
- `apps/trainer/src/pack/packStore.ts` is tested by
  `apps/trainer/__tests__/packStore.test.ts`. What a student does on the web
  build is tested in `apps/trainer/web-uat/`.
- `tools/check-pack.mjs` is tested by `tools/check-pack.test.mjs`, beside it.

A new function gets a test there named after it; a changed one has its
tests updated; a removed one takes its tests with it. A new source file
gets a test file named after it. In `tools/` that file is also added to the
command of `tools-unit`. A new suite goes in `dabbler.yaml`, in the table
above and, where CI can run it, in the CI workflow, with the same command; a
test holds all three together.

## How the maintainer would have the work done

The maintainer **strongly prefers** that a contributor work with
[dabbler-ai-orchestration](https://github.com/darndestdabbler/dabbler-ai-orchestration),
or with something equivalent. Equivalent means anything that ensures three
things:

1. **All work is cross-verified by another AI agent**, one that did not
   write it.
2. **All work is covered by automated tests.**
3. **All work is sufficiently documented**, for the person who uses the
   trainer and for the next person who changes it.

This repository is already set up for dabbler-ai-orchestration:
[`AGENTS.md`](AGENTS.md) instructs the AI that runs a session,
[`dabbler.yaml`](dabbler.yaml) declares the test suites,
[`docs/sessions/`](docs/sessions/) holds the session plan and the record
of every session so far, and [`docs/transcripts/`](docs/transcripts/) what was
said in them.

It is a strong preference and **not a condition**: a pull request made
another way is still read. The maintainer is happy to help any developer
get started with dabbler-ai-orchestration; ask in
[Discussions](https://github.com/darndestdabbler/chromatic-notation-trainer/discussions).

## A pull request from outside

1. **Open it against `main`.** The pull request template asks how the
   change was cross-verified, which tests cover it, and what documents it.
2. **CI runs every suite but `core-oracle`** on it. A failing suite is fixed
   in the pull request.
3. **The maintainer runs `core-oracle`, reviews it, and merges it between
   sessions**, never in the middle of one.
4. **A change too large to review in one reading is asked for in parts**,
   each its own pull request that can be read, tested and merged alone.

A change that alters what the trainer does also says so in
[`CHANGELOG.md`](CHANGELOG.md), and in the README or the page of
[the guide](docs/guide/) that describes it.

What is wanted most:

- **Chords**, which come next: the README's
  [*The work ahead*](README.md#the-work-ahead) says what they would bring.
  They touch most of the core, so ask in Discussions before you start.
- **Instruments**: each with its range, its fingering, its picture and its
  sound. The four there are in `packages/core/src/instruments/`.
- **Notations, as packs**: [the guide](docs/guide/packs.md#making-a-notation-of-your-own)
  says how to make one.
- **Programs for [`site/programs/`](site/programs/)**, the examples a teacher
  starts from: [*Writing a program*](docs/program-files.md) has the format.
