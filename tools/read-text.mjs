// What the commands that check a program or a pack share: reading a text from
// a file or a web address.
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

/** Whether a command was given a web address, and not a path. */
export const isAddress = (place) => /^https?:\/\//i.test(place);

/** A path as the person typed it: npm runs a command from the repository's root, and says where they were. */
export const typedPath = (place) => resolve(process.env.INIT_CWD ?? ".", place);

/** The text at a path or an address, without a byte order mark; an Error saying why it cannot be read. */
export async function readText(place) {
  if (!isAddress(place)) return new TextDecoder().decode(await readFile(typedPath(place)));
  const response = await fetch(place, { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`${place} could not be fetched: status ${response.status}`);
  return response.text();
}
