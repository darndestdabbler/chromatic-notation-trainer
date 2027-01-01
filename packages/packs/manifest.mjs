// A pack's manifest, as build.mjs writes it for the nine reference packs and
// tools/make-pack.mjs for a notation of anyone's own.

/**
 * The manifest of the pack `id`, naming its two files after it: the
 * Configurator's config and its LilyPond export. `built` is the version of
 * each tool it was built with, where that is known.
 */
export function packManifest({ id, name, description = "", author = "", licence = "", homepage = "", built = {} }) {
  return {
    packVersion: 1,
    id,
    name,
    description,
    author,
    licence,
    homepage,
    config: `${id}-config.json`,
    configSchema: "1.0",
    lilypondInclude: `${id}-from-configurator.ly`,
    built,
  };
}

/** A manifest as its manifest.json holds it. */
export const manifestText = (manifest) => JSON.stringify(manifest, null, 2) + "\n";
