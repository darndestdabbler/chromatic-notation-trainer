import type { NativeIntent } from 'expo-router';

/** A web link to an .abc file, a teacher's program: http or https, any host, a path ending in .abc. */
const PROGRAM_LINK = /^https?:\/\/[^/?#]+\/[^?#]*\.abc(?:[?#].*)?$/i;

/** A file on the phone, as Android hands it over: an address only the app it was opened with may read. */
const PHONE_FILE = /^content:\/\//i;

/**
 * The paths the phone opens the trainer with: a link to an .abc file tapped on the phone (session 130), which
 * app.json's intent filter sends here, opens the practice screen with the link as its `program`, to be opened there; a
 * .json file opened with the trainer (session 143), the only files app.json's other filters send, opens the pack screen
 * with its address as its `file`, encoded twice as expo-router decodes a parameter twice (reading the path, and in
 * useLocalSearchParams) and Android lets the trainer read that exact address alone; every other path is left as it is. A file SHARED to an app comes as an extra of the
 * intent, which neither React Native nor expo-linking passes on, so app.json has no filter for SEND.
 */
export const redirectSystemPath: NativeIntent['redirectSystemPath'] = ({ path }) =>
  PROGRAM_LINK.test(path)
    ? `/?program=${encodeURIComponent(path)}`
    : PHONE_FILE.test(path)
      ? `/pack?file=${encodeURIComponent(encodeURIComponent(path))}`
      : path;
