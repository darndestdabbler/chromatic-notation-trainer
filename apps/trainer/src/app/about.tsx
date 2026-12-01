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
        It plays a bar, or two bars of quarter notes, over and over at full speed: first you listen while the notes
        are played and each is lit in time, then it is your turn, for the same time, with the notes silent and each
        still lit in time, so you hear your own playing. Every pass starts with a count-in, so you know when to come
        in: a full bar, or, if you choose it in Settings, the bar&apos;s last two beats, counted by the large digit over
        the rhythm graph, and clicked too with the Metronome on. The Metronome beside the instrument governs every
        click: off by default, and struck through while it is off, it clicks nothing; turned on, it clicks the
        count-in and every beat of the bars. Tap Next for the next
        bars whenever you are ready, or set the loop button to stop after a number of listen-and-your-turn pairs.
        Tap a note to hear it: that goes into Manual Touch, where you tap any note, in any order, to hear it and
        see it lit; Play goes back to playing the bars.
      </Text>
      <Text style={styles.text}>
        Follow the training program series by series, or practise à la carte: choose the notation, the sequence, the
        rhythm and the note count yourself. Switch between them in Settings.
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
