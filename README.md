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

Status (2026-11-22): slice V2. One practice screen, in the training
program (series 1–3, with the key card) or à la carte, for the piano and
the mandolin, with its sound scheduled on the audio clock through
`react-native-audio-api`; settings, progress and about.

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

    npx expo start --web    # the app in a browser
    npx expo start          # the dev server, for the development build on a phone

The app plays through `react-native-audio-api`, a native module, so
**Expo Go no longer runs it**: a phone needs the app's own *development
build*. On Android it is built on this machine and installed over USB,
with no Expo account. The phone needs **Android 7.0 (API 24) or later**.

1. Install [Android Studio](https://developer.android.com/studio). It
   brings the Android SDK and the JDK the build uses. Open it once so it
   finishes installing the SDK.
2. On the phone, turn on **Developer options** (Settings → About phone →
   Software information → tap *Build number* seven times), then turn on
   **USB debugging** in Developer options. Connect the phone by USB and
   allow this computer when the phone asks.
3. From `apps/trainer`, build the development build and install it on the
   phone. Do this once, and again only when a native package changes:

       npx expo run:android --device

4. Then start the dev server and open the app in the development build,
   which finds the server on the same network or by scanning its QR code:

       npx expo start

The build writes the native project to `apps/trainer/android/`, which is
generated and ignored by git. The web needs no build.

The cloud build (EAS Build, whose `development` profile is kept in
`apps/trainer/eas.json`) and the iPhone wait for a rented Mac.

Serve the fixture notation packs on this machine, with CORS, from the root:

    node tools/serve-packs.mjs              # port 8080; --port <n> for another

and enter `http://localhost:8080/kite-4-369/` on the app's pack screen (on
a phone, this machine's network address in place of `localhost`).

Licence: CC0 1.0 (see `LICENSE`).
