import { useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text } from 'react-native';

import { tapToSound } from '../audio/audioApiPort';

/** The Chromatic Notation Configurator, where a notation is designed. */
export const CONFIGURATOR_URL = 'https://configurator.darndestdabbler.org/';

/** What the trainer does, and where a notation of your own is made; it scrolls, so a short window reads it all. */
export default function AboutScreen() {
  return (
    <ScrollView testID="about-screen" contentContainerStyle={styles.screen}>
      <AboutText />
    </ScrollView>
  );
}

/**
 * The About page's words (session 116): the screen's, and the practice screen's About popup's, which the app's
 * icon opens. The last taps' tap to sound is read as they are shown; none before a tap.
 */
export function AboutText() {
  const [figure] = useState(tapToSound);
  return (
    <>
      <Text style={styles.text}>
        The Chromatic Notation Trainer teaches you to read music written in a chromatic notation, where each of the
        twelve semitones has its own place on the staff.
      </Text>
      <Text style={styles.text}>
        It plays a bar, or two bars of quarter notes, over and over at full speed: first you listen while the notes
        are played and each is lit in time, then it is your turn, for the same time, with the notes silent and each
        still lit in time, so you hear your own playing. Every pass starts with a count-in, so you know when to come
        in: a full bar, or, if you choose it in Settings, the bar&apos;s last two beats, counted by the large digit over
        the staff, and clicked too with the Metronome on. The Metronome beside the instrument governs every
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
        The trainer draws any notation pack: choose one on the pack screen, or load another from its URL. To make a
        notation of your own, design it in the Chromatic Notation Configurator:
      </Text>
      <Text accessibilityRole="link" style={styles.link} onPress={() => void Linking.openURL(CONFIGURATOR_URL)}>
        {CONFIGURATOR_URL}
      </Text>
      {figure && (
        <Text style={styles.text}>
          {`Tap to sound: ${Math.round(figure.seconds * 1000)} ms, ` +
            (figure.taps === 1 ? 'from the one tap so far' : `the average of the last ${figure.taps} taps`) +
            ": from a tap to its note's start on the audio clock, with the output latency the device reports."}
        </Text>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { gap: 12, padding: 16 },
  text: { fontSize: 16, lineHeight: 22 },
  link: { fontSize: 16, color: '#1e63b5', textDecorationLine: 'underline' },
});
