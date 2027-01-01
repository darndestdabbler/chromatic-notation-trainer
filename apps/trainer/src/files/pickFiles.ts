import { getDocumentAsync } from 'expo-document-picker';
import { File as DeviceFile } from 'expo-file-system';
import { Platform } from 'react-native';

/** A file chosen in the picker: its name, and a way to read its text. */
export interface PickedFile {
  name: string;
  read(): Promise<string>;
}

/**
 * The files chosen in the platform's picker, or none when it is cancelled: the browser's offers files of that
 * `extension` (`.abc`) alone; the phone's offers every file, its name checked after.
 */
export async function pickFiles(extension: string, multiple: boolean): Promise<PickedFile[]> {
  const result = await getDocumentAsync({ type: Platform.OS === 'web' ? extension : '*/*', base64: false, multiple });
  if (result.canceled) return [];
  return result.assets.map(({ name, uri, file }) => ({ name, read: () => (file ? file.text() : new DeviceFile(uri).text()) }));
}

/**
 * The .json file at an address Android handed over (`content://…`). Its name is the address's last part, where that is
 * a name: some apps number their files instead, and Android sent it here as a .json, so it is then `notation.json`.
 */
export function jsonFileAt(uri: string): PickedFile {
  let path = uri.split(/[?#]/)[0];
  try {
    path = decodeURIComponent(path);
  } catch {}
  const last = path.slice(Math.max(path.lastIndexOf('/'), path.lastIndexOf(':')) + 1);
  return {
    name: /.\.json$/i.test(last) ? last : 'notation.json',
    async read() {
      try {
        return await new DeviceFile(uri).text();
      } catch {
        // The platform's own words are a Java exception.
        throw new Error('the phone did not let the trainer read it. Choose it here, with Open a file');
      }
    },
  };
}
