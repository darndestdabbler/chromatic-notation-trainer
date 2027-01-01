# The reference notation packs

`build.mjs` builds the nine reference notation packs: Oval-4-369,
Oval-3-369, Oval-2-3579, Oval-3-3579, Oval-3-48, Oval-4-48, Kite 4-369,
Heart-4-369 and Para-3-3579. It builds them from a Configurator release,
`v1.7.2` today. Each pack is a directory in `built/<id>/` with three
files:

- `manifest.json`: the pack's name, description, licence and homepage, the
  files beside it, and `built`, the Configurator release it was built from
  (`{"configurator": "1.7.2"}`);
- `<id>-config.json`: the Configurator config;
- `<id>-from-configurator.ly`: its LilyPond export.

## Building

```sh
npm run build -w packages/packs            # write built/ from v1.7.2
node packages/packs/build.mjs --check      # write nothing; exit 1 naming each stale file
node packages/packs/build.mjs --ref v1.7.1 --configurator ../chromatic-notation-configurator
```

The files are read from the release tag with `git show`, in the Configurator
checkout beside this repository (`--configurator` names another). The state
of its working tree does not matter. A release that lacks one of the nine
notations is refused, and the error names the notation and the release. The
suite `packs-build` builds the packs and then runs `test/build.test.mjs`.

The manifests are made by `manifest.mjs`, which `npm run make-pack` also uses to
make a pack of anyone's own notation (see the root README, *Checking a program
and making a pack*).

## Publishing the packs

The packs are published with the trainer's own site. On a push to `main`
that changes `built/`, `.github/workflows/pages.yml` deploys the web build
with each `built/<id>/` beside it as `packs/<id>/`, so nothing is
handed over to another repository. GitHub Pages serves them with
`Access-Control-Allow-Origin: *`, which the web build's fetch needs.

Each manifest's `homepage` is the URL the site serves that pack at,
`https://notationtrainer.darndestdabbler.org/packs/<id>/` (`SITE` in
`build.mjs`). The app's pack screen suggests those same nine URLs.
