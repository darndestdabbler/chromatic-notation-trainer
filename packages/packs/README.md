# The reference notation packs

`build.mjs` builds the four reference notation packs: Kite 4-369,
Oval-4-369, Oval-3-3579 and Oval-3-48. It builds them from a Configurator
release, `v1.2.0` today. Each pack is a directory in `built/<id>/` with three
files:

- `manifest.json`: the pack's name, description, licence and homepage, the
  files beside it, and `built`, the Configurator release it was built from
  (`{"configurator": "1.2.0"}`);
- `<id>-config.json`: the Configurator config;
- `<id>-from-configurator.ly`: its LilyPond export.

## Building

```sh
npm run build -w packages/packs            # write built/ from v1.2.0
node packages/packs/build.mjs --check      # write nothing; exit 1 naming each stale file
node packages/packs/build.mjs --ref v1.3.0 --configurator ../chromatic-notation-configurator
```

The files are read from the release tag with `git show`, in the Configurator
checkout beside this repository (`--configurator` names another). The state
of its working tree does not matter. A release that lacks one of the four
notations is refused, and the error names the notation and the release. The
suite `packs-build` builds the packs and then runs `test/build.test.mjs`.

## Handing the packs to the platform site

The platform repository (`chromatic-music-notation-exploration-platform`)
hosts the packs and does not build them. Its brief (H1) says how it takes
them:

1. Copy each `packages/packs/built/<id>/` to the platform repository's
   `site/packs/<id>/`.
2. Pin the trainer commit that built them in the platform's `versions.json`.

Each manifest's `homepage` is the URL the site serves that pack at,
`https://darndestdabbler.github.io/chromatic-music-notation-exploration-platform/packs/<id>/`.
The app's pack screen suggests those same four URLs.
