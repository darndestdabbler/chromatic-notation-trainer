import AsyncStorage from '@react-native-async-storage/async-storage';
import { AbcError, parseProgram, ProgramError, type Program } from '@cnt/core';
import { getDocumentAsync } from 'expo-document-picker';
import { File as DeviceFile } from 'expo-file-system';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import type { KeyValueStorage } from '@/settings/settingsStore';

/** The teacher's program open (session 130): one at a time, kept on the device with its text, so it opens offline. */
export interface OpenProgram {
  program: Program;
  /** The file's text, read again by the core when it is restored. */
  source: string;
  /** The file's name, as the picker or the link gave it. */
  name: string;
  /** The link it was fetched from, or none for a file. */
  link: string | null;
  /** When it was opened, in milliseconds since 1970. */
  opened: number;
}

/** A program that was not opened: the file, and where the core read a fault, its line and that line's neighbours. */
export interface ProgramFault {
  name: string;
  /** The line at fault, from 1, or none where the file was not read (not fetched, not an .abc file). */
  line: number | null;
  /** What is wrong, in the trainer's words, without the line's number. */
  words: string;
  /** The line at fault between its neighbours, each with its number. */
  lines: { number: number; text: string }[];
}

export interface ProgramState {
  open: OpenProgram | null;
  /** The last program refused, until another opens or it is dismissed. */
  fault: ProgramFault | null;
  opening: boolean;
}

/** A file chosen in the picker: its name, and a way to read its text. */
export interface PickedFile {
  name: string;
  read(): Promise<string>;
}

const KEY = 'program';

/** The file a link names: its last part of the path, as written. */
export function linkName(url: string): string {
  const path = url.split(/[?#]/)[0].replace(/\/+$/, '');
  const last = path.slice(path.lastIndexOf('/') + 1);
  try {
    return decodeURIComponent(last) || url;
  } catch {
    return last || url;
  }
}

/** The fault the core found in `source`, or its own words for anything else. */
function faultOf(name: string, source: string | null, error: unknown): ProgramFault {
  const line = error instanceof ProgramError || error instanceof AbcError ? error.line : null;
  const message = error instanceof Error ? error.message : String(error);
  if (line === null || source === null) return { name, line: null, words: message, lines: [] };
  const all = source.split(/\r?\n/);
  const lines = [line - 1, line, line + 1]
    .filter((n) => n >= 1 && n <= all.length)
    .map((number) => ({ number, text: all[number - 1] }));
  return { name, line, words: message.replace(/^line \d+(: |, )/, ''), lines };
}

/** A kept program read back through the core, or null if it is not there or no longer reads. */
function readKept(text: string | null): OpenProgram | null {
  if (!text) return null;
  try {
    const { source, name, link, opened } = JSON.parse(text);
    return { program: parseProgram(source), source, name, link: link ?? null, opened };
  } catch {
    return null;
  }
}

/**
 * The teacher's program, kept in `storage`: opened from a file the picker gives or from a link `fetchText` reads.
 * A program the core refuses is not opened, the one open stays, and the fault is held until another opens or it is
 * dismissed.
 */
export function programStore(
  storage: KeyValueStorage,
  fetchText: (url: string) => Promise<string>,
  pickFile: () => Promise<PickedFile | null>,
) {
  let current: ProgramState = { open: null, fault: null, opening: false };
  /** Counts the opens and removals, so a restore that one overtook does not undo it. */
  let changes = 0;
  const listeners = new Set<() => void>();
  const set = (next: ProgramState) => {
    current = next;
    listeners.forEach((listener) => listener());
  };
  const keep = async (open: OpenProgram | null) => {
    try {
      await storage.setItem(KEY, open ? JSON.stringify({ source: open.source, name: open.name, link: open.link, opened: open.opened }) : '');
    } catch {}
  };
  /** Reads `source` as a program: opened and kept, or refused with its fault. */
  const openText = async (name: string, link: string | null, read: () => Promise<string>) => {
    changes++;
    set({ ...current, opening: true });
    let source: string | null = null;
    let program: Program;
    try {
      source = await read();
      program = parseProgram(source);
    } catch (error) {
      set({ ...current, fault: faultOf(name, source, error), opening: false });
      return;
    }
    const open = { program, source, name, link, opened: Date.now() };
    set({ open, fault: null, opening: false });
    await keep(open);
  };
  return {
    get: () => current,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    /** Opens the kept program, with no network, if there is one that still reads and nothing was opened first. */
    async restore() {
      const before = changes;
      try {
        const open = readKept(await storage.getItem(KEY));
        if (open && changes === before) set({ ...current, open });
      } catch {}
    },
    /** Opens a file the learner picks: an .abc file alone; a cancelled pick changes nothing. */
    async openFile() {
      let file: PickedFile | null;
      try {
        file = await pickFile();
      } catch (error) {
        set({ ...current, fault: faultOf('The file', null, error) });
        return;
      }
      if (!file) return;
      if (!/\.abc$/i.test(file.name)) {
        set({ ...current, fault: faultOf(file.name, null, 'is not an .abc file: choose a program file, whose name ends in .abc') });
        return;
      }
      await openText(file.name, null, file.read);
    },
    /** Fetches the program at `url` and opens it. */
    async openLink(url: string) {
      const link = url.trim();
      await openText(linkName(link), link, async () => {
        try {
          return await fetchText(link);
        } catch (error) {
          throw new Error(`could not be fetched (${error instanceof Error ? error.message : String(error)}): check the link and the connection`);
        }
      });
    },
    /** Clears the fault shown. */
    dismiss: () => set({ ...current, fault: null }),
    /** Takes the open program away, and out of storage. */
    async remove() {
      changes++;
      set({ open: null, fault: null, opening: false });
      await keep(null);
    },
  };
}

/** A link's text, fetched with the platform's fetch; a status other than OK is a failure. */
async function fetchText(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`status ${response.status}`);
  return response.text();
}

/** The platform's picker: the browser's offers .abc files alone; the phone's offers every file, its name checked after. */
async function pickFile(): Promise<PickedFile | null> {
  const result = await getDocumentAsync({ type: Platform.OS === 'web' ? '.abc' : '*/*', base64: false });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  const web = asset.file;
  return { name: asset.name, read: () => (web ? web.text() : new DeviceFile(asset.uri).text()) };
}

/** The app's teacher's program, kept on the device. */
export const programs = programStore(AsyncStorage, fetchText, pickFile);

/** The teacher's program's state, re-rendering when it changes. */
export function useProgram(): ProgramState {
  return useSyncExternalStore(programs.subscribe, programs.get, programs.get);
}
