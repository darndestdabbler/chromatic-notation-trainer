import { router } from 'expo-router';
import type { LeadIn, StemPlace, TouchFace } from '@cnt/core';
import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { SPEEDS } from '@/player/exercisePlayer';
import { usePack } from '@/pack/packStore';
import { useProgram } from '@/program/programStore';
import {
  CHOICES,
  settings,
  stemPlaceOf,
  TOUCH,
  TOUCH_BUTTONS,
  TOUCH_MODES,
  TOUCH_RHYTHMS,
  useSettings,
  type Mode,
} from '@/settings/settingsStore';

const MODES: [Mode, string][] = [
  ['program', 'Training program'],
  ['a-la-carte', 'À la carte'],
];
const LEAD_INS: [LeadIn, string][] = [
  ['full', 'Full bar'],
  ['two', 'Two beats'],
];
const STEM_PLACES: [StemPlace, string][] = [
  ['middle', 'Middle'],
  ['side', 'Side'],
];
/** The touch instrument's faces, each with its name. */
export const TOUCH_FACES: [TouchFace, string][] = [
  ['staff', 'Heads on a staff'],
  ['letters', 'Letters'],
  ['heads', 'Large heads'],
];

/**
 * The settings this device keeps: the practice mode, then the General tab's groups (session 117). It scrolls, so a
 * short window (a phone on its side) reaches every setting.
 */
export default function SettingsScreen() {
  return (
    <ScrollView testID="settings-screen" contentContainerStyle={styles.screen}>
      <GeneralGroups>
        <PractiseGroup />
      </GeneralGroups>
    </ScrollView>
  );
}

/** The groups given, a horizontal rule between each two (session 117, docs/planning/mockups/settings-tabs.svg). */
export function Groups({ children }: { children: ReactNode }) {
  return (
    <View style={styles.groups}>
      {Children.toArray(children).map((group, i) => (
        <Fragment key={i}>
          {i > 0 && <View testID="rule" style={styles.rule} />}
          {group}
        </Fragment>
      ))}
    </View>
  );
}

/** A group of options: its label over its row of option buttons, and a line of words under them if given. */
export function OptionGroup({ label, under, children }: { label: string; under?: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.options}>{children}</View>
      {under && <Text style={styles.under}>{under}</Text>}
    </View>
  );
}

/**
 * Practise: the training program or à la carte, the Series tab's first group; with a teacher's program open, its title
 * between them (session 130).
 */
export function PractiseGroup() {
  const { mode } = useSettings();
  const { open } = useProgram();
  const modes: [Mode, string][] = open ? [MODES[0], ['teacher', open.program.title], MODES[1]] : MODES;
  return (
    <OptionGroup label="Practise">
      {modes.map(([value, label]) => (
        <Choice key={value} label={label} selected={mode === value} onPress={() => void settings.update({ mode: value })} />
      ))}
    </OptionGroup>
  );
}

/**
 * The General tab's groups (session 117), after any given first: the instrument, with Touch chosen its face, how it
 * plays, its buttons and its rhythm; the speed, the count-in's length, the palette, the stem's place where the pack
 * offers the choice (session 134, docs/planning/mockups/stem-switch.svg) and the way to the pack screen, `onLeave`
 * called as it is opened.
 */
export function GeneralGroups({ onLeave, children }: { onLeave?: () => void; children?: ReactNode }) {
  const s = useSettings();
  const { pack } = usePack();
  const mode = TOUCH_MODES.find((m) => m.id === s.touchMode)!;
  return (
    <Groups>
      {children}
      <OptionGroup label="Instrument">
        {CHOICES.map((i) => (
          <Choice key={i.id} label={i.name} selected={s.instrument === i.id} onPress={() => void settings.update({ instrument: i.id })} />
        ))}
      </OptionGroup>
      {s.instrument === TOUCH && (
        <OptionGroup label="Touch's face">
          {TOUCH_FACES.map(([face, name]) => (
            <Choice key={face} label={name} selected={s.touchFace === face} onPress={() => void settings.update({ touchFace: face })} />
          ))}
        </OptionGroup>
      )}
      {s.instrument === TOUCH && (
        <OptionGroup label="Touch plays" under={`${mode.name}: ${mode.like}.`}>
          {TOUCH_MODES.map((m) => (
            <Choice
              key={m.id}
              label={m.name}
              name={`${m.name} (${m.like})`}
              selected={s.touchMode === m.id}
              onPress={() => void settings.update({ touchMode: m.id })}
            />
          ))}
        </OptionGroup>
      )}
      {s.instrument === TOUCH && (
        <OptionGroup label="Touch's buttons">
          {TOUCH_BUTTONS.map((b) => (
            <Choice
              key={b.id}
              label={b.name}
              name={`Buttons: ${b.name}`}
              selected={s.touchButtons === b.id}
              onPress={() => void settings.update({ touchButtons: b.id })}
            />
          ))}
        </OptionGroup>
      )}
      {s.instrument === TOUCH && (
        <OptionGroup label="Touch's rhythm">
          {TOUCH_RHYTHMS.map((r) => (
            <Choice key={r.id} label={r.name} selected={s.touchRhythm === r.id} onPress={() => void settings.update({ touchRhythm: r.id })} />
          ))}
        </OptionGroup>
      )}
      <OptionGroup label="Speed">
        {SPEEDS.map((speed) => (
          <Choice
            key={speed}
            label={`${speed}x`}
            name={`Speed ${speed}x`}
            selected={s.speed === speed}
            onPress={() => void settings.update({ speed })}
          />
        ))}
      </OptionGroup>
      <OptionGroup label="Lead-in">
        {LEAD_INS.map(([value, label]) => (
          <Choice key={value} label={label} selected={s.leadIn === value} onPress={() => void settings.update({ leadIn: value })} />
        ))}
      </OptionGroup>
      <OptionGroup label="Palette">
        <Choice label="Standard" selected={!s.colourblindSafe} onPress={() => void settings.update({ colourblindSafe: false })} />
        <Choice
          label="Colourblind-safe"
          selected={s.colourblindSafe}
          onPress={() => void settings.update({ colourblindSafe: true })}
        />
      </OptionGroup>
      {pack.notation.stems.choosable && (
        <OptionGroup label="Stem">
          {STEM_PLACES.map(([place, label]) => (
            <Choice
              key={place}
              label={label}
              name={`Stem: ${label}`}
              selected={stemPlaceOf(s, pack) === place}
              onPress={() => void settings.update({ stems: { ...s.stems, [pack.manifest.id]: place } })}
            />
          ))}
        </OptionGroup>
      )}
      <OptionGroup label="Notation pack" under={`In use: ${pack.manifest.name}. Choose another, open one from a file, or load one from its URL.`}>
        <Choice
          label="Notation pack"
          onPress={() => {
            onLeave?.();
            router.push('/pack');
          }}
        />
      </OptionGroup>
    </Groups>
  );
}

/** An option button: blue when it is the one chosen. Its name, read aloud, is its label unless given. */
export function Choice({
  label,
  name = label,
  selected = false,
  onPress,
}: {
  label: string;
  name?: string;
  selected?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.choice, selected && styles.choiceSelected]}>
      <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 16 },
  groups: { gap: 14 },
  rule: { height: 1.5, backgroundColor: '#d6dade' },
  group: { gap: 8 },
  label: { fontSize: 14, fontWeight: '600', color: '#5f6368' },
  options: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  under: { fontSize: 13, color: '#5f6368' },
  choice: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, backgroundColor: '#e8e8e8' },
  choiceSelected: { backgroundColor: '#1e88e5' },
  choiceText: { fontSize: 15, fontWeight: '600' },
  choiceTextSelected: { color: '#ffffff' },
});
