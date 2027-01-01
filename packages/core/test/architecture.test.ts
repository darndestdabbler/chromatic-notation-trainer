// The core has zero runtime dependencies and imports nothing but itself:
// no npm package, no React or Expo, no Node built-in.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");

const specifierPattern =
  /\b(?:import|export)\s[^'"]*?\bfrom\s*["']([^"']+)["']|\bimport\s*["']([^"']+)["']|\b(?:import|require)\s*\(\s*["']([^"']+)["']\s*\)/g;

function specifiers(source: string): string[] {
  return [...source.matchAll(specifierPattern)].map((m) => m[1] ?? m[2] ?? m[3]);
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

test("specifiers finds every form of import", () => {
  const source = [
    'import { a } from "./a";',
    "import b from '../b';",
    'import * as c from "c";',
    'import "./side-effect";',
    'export { d } from "node:fs";',
    'export * from "./e";',
    'const f = await import("f");',
    'const g = require("g");',
    "import type {\n  H,\n} from './h';",
  ].join("\n");
  assert.deepEqual(specifiers(source), [
    "./a",
    "../b",
    "c",
    "./side-effect",
    "node:fs",
    "./e",
    "f",
    "g",
    "./h",
  ]);
});

test("the core's package.json declares no dependencies", () => {
  const manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  assert.equal(manifest.dependencies, undefined);
  assert.equal(manifest.peerDependencies, undefined);
  assert.equal(manifest.optionalDependencies, undefined);
});

test("every import under src/ is relative", () => {
  const files = sourceFiles(join(root, "src"));
  assert.ok(files.length > 0, "src/ has no source files");
  const offending = files.flatMap((file) =>
    specifiers(readFileSync(file, "utf8"))
      .filter((s) => !s.startsWith("./") && !s.startsWith("../"))
      .map((s) => `${file}: ${s}`),
  );
  assert.deepEqual(offending, []);
});
