import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';

import { adbCandidates, choose, findAdb, parseDevices } from './phone.mjs';

const root = path.join('D:', 'repo');
const options = { adb: 'adb.exe', node: 'node.exe', expoCli: 'expo-cli', root };

test('one device gives the reverse, then the --localhost start in apps/trainer', () => {
  const plan = choose([{ serial: 'R58M', state: 'device' }], options);
  assert.equal(plan.stop, undefined);
  assert.deepEqual(plan.commands, [
    { file: 'adb.exe', args: ['reverse', 'tcp:8081', 'tcp:8081'], cwd: root },
    { file: 'node.exe', args: ['expo-cli', 'start', '--localhost'], cwd: path.join(root, 'apps', 'trainer') },
  ]);
});

test('no device stops with its sentence and no command', () => {
  const plan = choose([], options);
  assert.match(plan.stop, /No phone is attached/);
  assert.equal(plan.commands, undefined);
});

test('an unauthorized phone stops with its sentence and no command', () => {
  const plan = choose([{ serial: 'R58M', state: 'unauthorized' }], options);
  assert.match(plan.stop, /allow USB debugging from this computer/);
  assert.equal(plan.commands, undefined);
});

test('an offline phone stops with its sentence and no command', () => {
  const plan = choose([{ serial: 'R58M', state: 'offline' }], options);
  assert.match(plan.stop, /is offline/);
  assert.equal(plan.commands, undefined);
});

test('two devices stop with a sentence naming them, and no command', () => {
  const plan = choose([{ serial: 'R58M', state: 'device' }, { serial: 'emulator-5554', state: 'device' }], options);
  assert.match(plan.stop, /More than one device/);
  assert.match(plan.stop, /R58M/);
  assert.match(plan.stop, /emulator-5554/);
  assert.equal(plan.commands, undefined);
});

test("adb's three places are tried in order: PATH, ANDROID_HOME, then %LOCALAPPDATA%", () => {
  const env = { PATH: 'C:\\bin;C:\\tools', ANDROID_HOME: 'C:\\sdk', LOCALAPPDATA: 'C:\\Users\\me\\AppData\\Local' };
  const tried = [];
  assert.equal(findAdb(env, (file) => (tried.push(file), false), 'win32'), null);
  assert.deepEqual(tried, [
    'C:\\bin\\adb.exe',
    'C:\\tools\\adb.exe',
    'C:\\sdk\\platform-tools\\adb.exe',
    'C:\\Users\\me\\AppData\\Local\\Android\\Sdk\\platform-tools\\adb.exe',
  ]);
  assert.deepEqual(adbCandidates(env, 'win32'), tried);
  assert.equal(findAdb(env, (file) => file.startsWith('C:\\sdk'), 'win32'), 'C:\\sdk\\platform-tools\\adb.exe');
});

test("Windows' line endings in adb devices are read", () => {
  const text = '* daemon not running; starting now at tcp:5037\r\n* daemon started successfully\r\nList of devices attached\r\nR58M123\tdevice\r\nemulator-5554\toffline\r\n\r\n';
  assert.deepEqual(parseDevices(text), [
    { serial: 'R58M123', state: 'device' },
    { serial: 'emulator-5554', state: 'offline' },
  ]);
  assert.deepEqual(parseDevices('List of devices attached\r\n\r\n'), []);
});
