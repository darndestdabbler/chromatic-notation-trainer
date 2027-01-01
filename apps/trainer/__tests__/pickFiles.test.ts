import { getDocumentAsync } from 'expo-document-picker';
import { File as DeviceFile } from 'expo-file-system';
import { Platform } from 'react-native';

import { jsonFileAt, pickFiles } from '../src/files/pickFiles';

jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-file-system', () => ({
  File: jest.fn((uri: string) => ({ text: async () => `text at ${uri}` })),
}));

const picker = getDocumentAsync as jest.Mock;
const os = Platform.OS;
afterEach(() => void (Platform.OS = os));

test('a cancelled pick gives no file', async () => {
  picker.mockResolvedValue({ canceled: true, assets: null });
  expect(await pickFiles('.json', true)).toEqual([]);
});

test('the browser is asked for the extension, and each file is read from what it gives', async () => {
  Platform.OS = 'web';
  const asset = (name: string) => ({ name, uri: `blob:${name}`, file: { text: async () => `text of ${name}` } });
  picker.mockResolvedValue({ canceled: false, assets: [asset('a.json'), asset('b.json')] });
  const files = await pickFiles('.json', true);
  expect(picker).toHaveBeenLastCalledWith({ type: '.json', base64: false, multiple: true });
  expect(files.map((f) => f.name)).toEqual(['a.json', 'b.json']);
  expect(await Promise.all(files.map((f) => f.read()))).toEqual(['text of a.json', 'text of b.json']);
});

test('the phone is asked for every file, and one is read from its place on the device', async () => {
  Platform.OS = 'android';
  picker.mockResolvedValue({ canceled: false, assets: [{ name: 'a.abc', uri: 'file:///cache/a.abc' }] });
  const [file] = await pickFiles('.abc', false);
  expect(picker).toHaveBeenLastCalledWith({ type: '*/*', base64: false, multiple: false });
  expect(await file.read()).toBe('text at file:///cache/a.abc');
});

test('a .json file at an address is named by it, or notation.json where it has no such name, and read from there', async () => {
  for (const [uri, name] of [
    ['content://com.android.externalstorage.documents/document/primary%3ADownload%2Fmy%20kites.json', 'my kites.json'],
    ['content://com.android.externalstorage.documents/document/primary%3Akites.JSON', 'kites.JSON'],
    ['content://com.sec.android.app.myfiles.FileProvider/device_storage/Download/50%.json?x=1', '50%.json'],
    ['content://media/external/file/123', 'notation.json'],
    ['content://com.android.providers.downloads.documents/document/msf%3A55', 'notation.json'],
  ]) {
    const file = jsonFileAt(uri);
    expect(file.name).toBe(name);
    expect(await file.read()).toBe(`text at ${uri}`);
  }
  (DeviceFile as unknown as jest.Mock).mockReturnValueOnce({ text: async () => Promise.reject(new Error('java.lang.SecurityException')) });
  await expect(jsonFileAt('content://x/a.json').read()).rejects.toThrow('the phone did not let the trainer read it. Choose it here, with Open a file');
});
