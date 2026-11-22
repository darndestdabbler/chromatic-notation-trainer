# chromatic-notation-trainer

A cross-platform app (iPhone, Android, web) that fetches a chromatic
notation's configuration from a URL and teaches a student to play from
that notation on their instrument: progressive exercises with fingering
pictures and played-first audio, then public domain songs in three keys.

The fifth repository of the chromatic-notation platform, beside the
shape toolkit, the Configurator, the LilyPond engine and the
documentation home. The plan is `docs/planning/solution-plan.md` (from
`docs/planning/brief.md`); the sessions that build it are written under
`docs/sessions/`.

Status (2026-11-19): walking skeleton. The app shows its title, read from
the core.

## Layout

One npm workspace (the root `package.json`):

| Path | What it is |
|---|---|
| `packages/core` (`@cnt/core`) | Every rule about music and notation. Pure TypeScript with no runtime dependencies, consumed as source (`exports` → `src/index.ts`); tested in Node with `node --test` through `tsx`. |
| `apps/trainer` | The Expo app (TypeScript, Expo Router, SDK 58). Draws and plays only; reaches the core through the workspace dependency `@cnt/core`. |

`packages/packs`, the pack builder, joins the workspace later (V5).

## Handoff artifacts

Nothing here runs on a server. What is handed over:

| Artifact | Built from | Standard command | Hosted by |
|---|---|---|---|
| iOS and Android binaries | `apps/trainer` | `eas build` (EAS Build, cloud) | TestFlight, Play internal testing |
| Static web build | `apps/trainer` | `npx expo export --platform web` | the platform site, as a link |
| Notation packs | `packages/packs` | `node packages/packs/build.mjs <config.json> <export.ly> --out dist/packs/<id>` | the platform site under `site/packs/` |
| Sound banks | `tools/build-bank.mjs` | `node tools/build-bank.mjs --instrument piano` (or `mandolin`) | bundled with the app |

Only the app exists so far; the others arrive with the sessions that
build them.

## Running it

Install once, at the root:

    npm install

Run the tests:

    npm test -w packages/core          # suite core-unit
    npm run check -w apps/trainer      # suite app-check: tsc --noEmit, then jest

Run the app, from `apps/trainer`:

    npx expo start          # the dev server; scan its QR code with Expo Go
    npx expo start --web    # the app in a browser

On a phone, install the free **Expo Go** client (App Store or Google Play)
and scan the QR code `npx expo start` prints; no build and no store account
are needed.

Serve the fixture notation packs on this machine, with CORS, from the root:

    node tools/serve-packs.mjs              # port 8080; --port <n> for another

and enter `http://localhost:8080/kite-4-369/` on the app's pack screen (on
a phone, this machine's network address in place of `localhost`).

Licence: CC0 1.0 (see `LICENSE`).
