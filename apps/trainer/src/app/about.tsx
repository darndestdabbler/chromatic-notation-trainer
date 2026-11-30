import { Linking, StyleSheet, Text, View } from 'react-native';

import { PACK_URLS } from '@/pack/packStore';

/** The platform site the pack screen's defaults come from: their URL up to `packs/`. */
export const PLATFORM_URL = PACK_URLS[0].url.slice(0, PACK_URLS[0].url.indexOf('packs/'));

/** What the trainer does, and where a custom notation is got or built. */
export default function AboutScreen() {
  return (
    <View style={styles.screen}>
      <Text style={styles.text}>
        The Chromatic Notation Trainer teaches you to read music written in a chromatic notation, where each of the
        twelve semitones has its own place on the staff.
      </Text>
      <Text style={styles.text}>
        It plays a bar, or two bars of quarter notes, over and over: first you listen to the beats, then to the notes,
        then you try it yourself, while the beats click and each note is lit in time. On an instrument such as the
        mandolin you try the fingering before the playing; on the piano, where fingering is playing, you play each
        time. The bars are played at half speed first and then at full speed, except whole notes, which are played at
        full speed only. Tap Next for the next bars whenever you are ready, or set the loop button to stop after a
        number of passes.
      </Text>
      <Text style={styles.text}>
        Follow the training program series by series, or practise à la carte: choose the notation, the sequence, the
        rhythm and the note count yourself. Switch between them, or turn half speed first off, in Settings.
      </Text>
      <Text style={styles.text}>
        The trainer draws any notation pack. To get another notation, or to build your own, visit the chromatic music
        notation exploration platform, then load the pack&apos;s URL on the pack screen:
      </Text>
      <Text accessibilityRole="link" style={styles.link} onPress={() => void Linking.openURL(PLATFORM_URL)}>
        {PLATFORM_URL}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, gap: 12, padding: 16 },
  text: { fontSize: 16, lineHeight: 22 },
  link: { fontSize: 16, color: '#1e63b5', textDecorationLine: 'underline' },
});
