// A notation pack (packVersion 1): a directory served as static files, with
// a manifest.json naming the Configurator config and the .ly export beside
// it. The core fetches through the `fetch` it is given, so it stays free of
// any platform's network code.
import { loadNotation, type Notation } from "./notation";

export interface Manifest {
  packVersion: 1;
  id: string;
  name: string;
  description: string;
  author: string;
  licence: string;
  homepage: string;
  /** The config's file name, relative to the pack directory. */
  config: string;
  configSchema: "1.0";
  /** The .ly export's file name, relative to the pack directory. */
  lilypondInclude: string;
  /** The versions the pack was built with, by tool. */
  built: Record<string, string>;
  /** Printable files by song, then key, relative to the pack directory. */
  printables?: Record<string, Record<string, string>>;
}

export interface Pack {
  /** The pack directory's URL, ending in a slash; for one opened from a file, `file:` and its name. Packs are told apart by it. */
  url: string;
  /** The file it was opened from, where it was not loaded from a URL. */
  file?: string;
  manifest: Manifest;
  /** The config as fetched, so it can be kept and loaded again. */
  config: unknown;
  notation: Notation;
}

/** The part of the platform's `fetch` the loader uses. */
export type Fetch = (url: string) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;

/** A pack that cannot be fetched or whose manifest is not valid; `field` names the URL or field at fault. */
export class PackError extends Error {
  readonly field: string;
  constructor(field: string, message: string) {
    super(`${field}: ${message}`);
    this.name = "PackError";
    this.field = field;
  }
}

type Json = Record<string, unknown>;

function object(value: unknown, field: string): Json {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new PackError(field, value === undefined ? "is missing" : "must be an object");
  }
  return value as Json;
}

function string(value: unknown, field: string): string {
  if (typeof value !== "string") {
    throw new PackError(field, value === undefined ? "is missing" : "must be a string");
  }
  return value;
}

/** A file name inside the pack: relative, with no `..`, `.` or empty segment. */
function fileName(value: unknown, field: string): string {
  const name = string(value, field);
  // `%` is refused too, so no escape can spell a `..` or `/` this check does not see.
  if (/[\\:?#%]/.test(name) || name.split("/").some((part) => part === "" || part === "." || part === "..")) {
    throw new PackError(field, `must name a file inside the pack: "${name}"`);
  }
  return name;
}

function strings<T>(value: unknown, field: string, item: (v: unknown, f: string) => T): Record<string, T> {
  const o = object(value, field);
  return Object.fromEntries(Object.entries(o).map(([key, v]) => [key, item(v, `${field}.${key}`)]));
}

/**
 * Validates a parsed manifest.json. Throws a PackError naming the first
 * field that is missing, of the wrong type, or not supported.
 */
export function loadManifest(json: unknown): Manifest {
  const m = object(json, "manifest");
  if (m.packVersion !== 1) {
    throw new PackError(
      "manifest.packVersion",
      m.packVersion === undefined ? "is missing" : `is not supported: ${JSON.stringify(m.packVersion)}`,
    );
  }
  const configSchema = string(m.configSchema, "manifest.configSchema");
  if (configSchema !== "1.0") {
    throw new PackError("manifest.configSchema", `is not supported: "${configSchema}"`);
  }
  return {
    packVersion: 1,
    id: string(m.id, "manifest.id"),
    name: string(m.name, "manifest.name"),
    description: string(m.description, "manifest.description"),
    author: string(m.author, "manifest.author"),
    licence: string(m.licence, "manifest.licence"),
    homepage: string(m.homepage, "manifest.homepage"),
    config: fileName(m.config, "manifest.config"),
    configSchema,
    lilypondInclude: fileName(m.lilypondInclude, "manifest.lilypondInclude"),
    built: strings(m.built, "manifest.built", string),
    ...(m.printables === undefined
      ? {}
      : { printables: strings(m.printables, "manifest.printables", (v, f) => strings(v, f, fileName)) }),
  };
}

async function fetchJson(fetch: Fetch, url: string): Promise<unknown> {
  let text: string;
  try {
    const response = await fetch(url);
    if (!response.ok) throw new PackError(url, `could not be fetched: status ${response.status}`);
    text = await response.text();
  } catch (error) {
    if (error instanceof PackError) throw error;
    throw new PackError(url, `could not be fetched: ${error instanceof Error ? error.message : String(error)}`);
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new PackError(url, "is not JSON");
  }
}

/**
 * A loader of packs by their directory URL through `fetch`. It fetches
 * manifest.json and the config it names, validates both (the config
 * throwing a NotationError) and keeps each good pack, so a URL already
 * loaded is not fetched again. Throws a PackError for a failed fetch, a
 * response that is not OK or not JSON, or a bad manifest.
 */
export function packLoader(fetch: Fetch): (url: string) => Promise<Pack> {
  const cache = new Map<string, Pack>();
  return async (url) => {
    const base = url.endsWith("/") ? url : `${url}/`;
    const cached = cache.get(base);
    if (cached) return cached;
    const manifest = loadManifest(await fetchJson(fetch, `${base}manifest.json`));
    const config = await fetchJson(fetch, base + manifest.config);
    const pack = { url: base, manifest, config, notation: loadNotation(config) };
    cache.set(base, pack);
    return pack;
  };
}

/** A file on the device: its name, without a folder, and its text. */
export interface PackFile {
  name: string;
  text: string;
}

/** The manifest of a config opened alone: what the config says of itself, and no export. */
function manifestOf(config: unknown, name: string): Manifest {
  const { author, description } = (config as { meta?: Json }).meta ?? {};
  return {
    packVersion: 1,
    // Not a slug, which could be a bundled pack's id.
    id: `file:${name}`,
    name,
    description: typeof description === "string" ? description : "",
    author: typeof author === "string" ? author : "",
    licence: "",
    homepage: "",
    // The file's own name may hold what a manifest refuses; Pack.file keeps it.
    config: "config.json",
    configSchema: "1.0",
    lilypondInclude: "export.ly",
    built: {},
  };
}

/** A config's own name for its notation (`meta.notationLabel`), or none. */
function labelOf(config: unknown): string | undefined {
  const label = (config as { meta?: Json }).meta?.notationLabel;
  return typeof label === "string" && label.trim() ? label.trim() : undefined;
}

/**
 * The pack in files opened from the device: a config the Configurator saved,
 * alone, named by its own label or else by the file; or a pack's manifest.json
 * with the config it names. Throws a PackError whose field is the file's name
 * for anything else, or for a file the trainer cannot read.
 */
export function packFromFiles(files: readonly PackFile[]): Pack {
  const read = files.map(({ name, text }) => {
    if (!/\.json$/i.test(name)) throw new PackError(name, "is not a .json file");
    try {
      return { name, json: JSON.parse(text.replace(/^\uFEFF/, "")) as unknown };
    } catch {
      throw new PackError(name, "is not JSON");
    }
  });
  /** What the core says of one file, under that file's name. */
  const inFile = <T>(name: string, load: () => T): T => {
    try {
      return load();
    } catch (error) {
      throw new PackError(name, error instanceof Error ? error.message : String(error));
    }
  };
  const manifestFile = read.find(
    ({ name, json }) => /^manifest\.json$/i.test(name) || (typeof json === "object" && json !== null && "packVersion" in json),
  );
  if (!manifestFile) {
    if (read.length !== 1) {
      throw new PackError(
        read.map((f) => f.name).join(", ") || "no file",
        "choose one notation, or a pack's manifest.json and the config it names",
      );
    }
    const [{ name: file, json: config }] = read;
    const notation = inFile(file, () => loadNotation(config));
    const name = labelOf(config) ?? (file.replace(/\.json$/i, "") || file);
    return { url: `file:${name}`, file, manifest: manifestOf(config, name), config, notation };
  }
  const manifest = inFile(manifestFile.name, () => loadManifest(manifestFile.json));
  const configName = manifest.config.slice(manifest.config.lastIndexOf("/") + 1);
  const configFile = read.find((f) => f !== manifestFile && f.name === configName);
  if (!configFile) {
    throw new PackError(manifestFile.name, `choose it together with ${configName}, the config it names`);
  }
  const other = read.find((f) => f !== manifestFile && f !== configFile);
  if (other) throw new PackError(other.name, `is not part of that pack: choose ${manifestFile.name} and ${configName} alone`);
  const notation = inFile(configFile.name, () => loadNotation(configFile.json));
  return { url: `file:${manifest.name}`, file: manifestFile.name, manifest, config: configFile.json, notation };
}
