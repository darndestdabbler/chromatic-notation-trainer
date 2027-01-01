import type { NativeIntent } from 'expo-router';

/** A web link to an .abc file, a teacher's program: http or https, any host, a path ending in .abc. */
const PROGRAM_LINK = /^https?:\/\/[^/?#]+\/[^?#]*\.abc(?:[?#].*)?$/i;

/**
 * The paths the phone opens the trainer with (session 130): a link to an .abc file tapped on the phone, which
 * app.json's intent filter sends here, opens the practice screen with the link as its `program`, to be opened there;
 * every other path is left as it is.
 */
export const redirectSystemPath: NativeIntent['redirectSystemPath'] = ({ path }) =>
  PROGRAM_LINK.test(path) ? `/?program=${encodeURIComponent(path)}` : path;
