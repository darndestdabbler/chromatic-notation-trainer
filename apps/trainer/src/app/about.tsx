import { useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';

import { tapToSound } from '../audio/audioApiPort';

/** The guide on the trainer's own site, its instructions (session 136). */
export const INSTRUCTIONS_URL = 'https://notationtrainer.darndestdabbler.org/guide/';

/** What the trainer does, and where its instructions are; it scrolls, so a short window reads it all. */
export default function AboutScreen() {
  return (
    <ScrollView testID="about-screen" contentContainerStyle={styles.screen}>
      <AboutText />
    </ScrollView>
  );
}

/** The About page's two lists (session 125, docs/planning/mockups/about-tab.svg as the operator approved it). */
export const ABOUT_LISTS: readonly { heading: string; bullets: readonly string[] }[] = [
  {
    heading: 'For learning a chromatic notation',
    bullets: ['Plays selected bars and songs', 'Progressively harder exercises', 'In Adaptive rhythm, waits for the right note'],
  },
  {
    heading: 'For playing along',
    bullets: ['An on-board instrument that looks like the notes', 'Fingering shown for some instruments', 'Strike, Pluck and Strum'],
  },
];

/**
 * The About page's words: the screen's, and the settings popup's About tab's, which the app's icon opens. Since
 * session 125 two short lists and the link to the instructions. The last taps' tap to sound is read as they are
 * shown; none before a tap.
 */
export function AboutText() {
  const [figure] = useState(tapToSound);
  return (
    <>
      {ABOUT_LISTS.map(({ heading, bullets }) => (
        <View key={heading} style={styles.list}>
          <Text style={styles.heading}>{heading}</Text>
          {bullets.map((bullet) => (
            <View key={bullet} style={styles.bullet}>
              <Text style={styles.text}>{'\u2022'}</Text>
              <Text style={[styles.text, styles.bulletText]}>{bullet}</Text>
            </View>
          ))}
        </View>
      ))}
      <View>
        <Text style={styles.text}>Instructions:</Text>
        <Text
          accessibilityRole="link"
          accessibilityLabel={INSTRUCTIONS_URL}
          style={styles.link}
          onPress={() => void Linking.openURL(INSTRUCTIONS_URL)}>
          notationtrainer.darndestdabbler.org
        </Text>
      </View>
      {figure && (
        <Text style={styles.figure}>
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
  list: { gap: 4 },
  heading: { fontSize: 16, lineHeight: 22, fontWeight: '700' },
  bullet: { flexDirection: 'row', gap: 8, paddingLeft: 4 },
  bulletText: { flexShrink: 1 },
  text: { fontSize: 16, lineHeight: 22 },
  link: { fontSize: 16, color: '#1e63b5', textDecorationLine: 'underline' },
  figure: { fontSize: 13, lineHeight: 18, color: '#5f6368' },
});
