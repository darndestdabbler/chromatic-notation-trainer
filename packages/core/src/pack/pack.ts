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
  /** The pack directory's URL, ending in a slash. */
  url: string;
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
