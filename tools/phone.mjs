#!/usr/bin/env node
// Starts the app on the Samsung over USB: `npm run phone`.
//
// Finds adb, checks that exactly one phone is attached and ready, forwards
// the phone's port 8081 to this machine's (`adb reverse`), and starts the
// dev server in apps/trainer on localhost. The development build then opens
// http://localhost:8081 -- no network, no firewall, no QR code.
//
// The parsing of `adb devices` and the choice of commands are pure functions,
// exported for tools/phone.test.mjs; importing this file runs nothing.

import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SERVER = 'http://localhost:8081';
export const OPEN_LINE = `Open the app on the phone and choose ${SERVER}.`;

/** Where adb may be, in the order tried: each folder on PATH, then ANDROID_HOME, then the SDK Android Studio installs. */
export function adbCandidates(env, platform = process.platform) {
  const p = platform === 'win32' ? path.win32 : path.posix;
  const exe = platform === 'win32' ? 'adb.exe' : 'adb';
  const pathVar = env.PATH ?? env.Path ?? '';
  const dirs = pathVar.split(p.delimiter).filter(Boolean);
  if (env.ANDROID_HOME) dirs.push(p.join(env.ANDROID_HOME, 'platform-tools'));
  if (env.LOCALAPPDATA) dirs.push(p.join(env.LOCALAPPDATA, 'Android', 'Sdk', 'platform-tools'));
  return dirs.map((dir) => p.join(dir, exe));
}

/** The first candidate that exists, or null. */
export function findAdb(env, exists = existsSync, platform = process.platform) {
  return adbCandidates(env, platform).find((file) => exists(file)) ?? null;
}

/** `adb devices` output → [{ serial, state }]. */
export function parseDevices(text) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('List of devices') && !line.startsWith('*'))
    .map((line) => {
      const [serial, state = ''] = line.split(/\s+/);
      return { serial, state };
    });
}

/**
 * What to do with the devices attached: { commands } to run in order, or
 * { stop } -- the sentence to stop with, and no command.
 */
export function choose(devices, { adb, node, expoCli, root }) {
  if (devices.length === 0) {
    return { stop: 'No phone is attached: plug the Samsung in by USB, with USB debugging on, and run this again.' };
  }
  if (devices.length > 1) {
    const names = devices.map((d) => `${d.serial} (${d.state})`).join(', ');
    return { stop: `More than one device is attached (${names}): unplug all but the Samsung and run this again.` };
  }
  const { serial, state } = devices[0];
  if (state === 'unauthorized') {
    return { stop: `The phone (${serial}) has not allowed this computer: unlock it, allow USB debugging from this computer, and run this again.` };
  }
  if (state === 'offline') {
    return { stop: `The phone (${serial}) is offline: unplug it, plug it in again, and run this again.` };
  }
  if (state !== 'device') {
    return { stop: `The phone (${serial}) is not ready (${state}): unplug it, plug it in again, and run this again.` };
  }
  return {
    commands: [
      { file: adb, args: ['reverse', 'tcp:8081', 'tcp:8081'], cwd: root },
      { file: node, args: [expoCli, 'start', '--localhost'], cwd: path.join(root, 'apps', 'trainer') },
    ],
  };
}

function fail(sentence) {
  console.error(sentence);
  process.exit(1);
}

function main() {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const adb = findAdb(process.env);
  if (!adb) {
    fail('adb was not found on PATH, under ANDROID_HOME or in %LOCALAPPDATA%\\Android\\Sdk\\platform-tools: install Android Studio (see the README) and run this again.');
  }
  const listed = spawnSync(adb, ['devices'], { encoding: 'utf8', timeout: 30_000 });
  if (listed.status !== 0) {
    fail(`adb devices failed: ${(listed.stderr || listed.error?.message || '').trim()}`);
  }
  const appRequire = createRequire(path.join(root, 'apps', 'trainer', 'package.json'));
  const plan = choose(parseDevices(listed.stdout), {
    adb,
    node: process.execPath,
    expoCli: appRequire.resolve('expo/bin/cli'),
    root,
  });
  if (plan.stop) fail(plan.stop);

  const [reverse, start] = plan.commands;
  const reversed = spawnSync(reverse.file, reverse.args, { cwd: reverse.cwd, stdio: 'inherit', timeout: 30_000 });
  if (reversed.status !== 0) fail('adb reverse tcp:8081 tcp:8081 failed: unplug the phone, plug it in again, and run this again.');

  console.log(`\n${OPEN_LINE}\n`);
  const server = spawn(start.file, start.args, { cwd: start.cwd, stdio: 'inherit' });
  server.on('exit', (code) => process.exit(code ?? 0));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
