import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';

import { jsonFileAt } from '@/files/pickFiles';
import { BUNDLED_PACKS, PACK_URLS, packs, usePack } from '@/pack/packStore';

/** The window's width from which a pack's file or URL stands beside its buttons rather than under them. */
const WIDE = 600;

/**
 * Choose the notation pack (docs/planning/mockups/notation-from-a-file.html):
 * one bundled with the app, one of the learner's own, one opened from a file,
 * or one loaded by URL; the one in use is blue, as a chosen option is in the
 * settings. A pack that is refused or fails to load leaves the current one in
 * use. It scrolls, so a short window reaches Load and the error
 * under it; a tap on a button reaches it with the field's keyboard up.
 */
export default function PackScreen() {
  const { pack, own, error, fileError, loading } = usePack();
  const [url, setUrl] = useState(pack.file ? '' : pack.url);
  // A .json opened with the trainer on the phone (+native-intent.tsx): opened as one chosen here is, and its address
  // cleared, so the same file opened again is read again.
  const { file } = useLocalSearchParams<{ file?: string }>();
  useEffect(() => {
    if (!file) return;
    void packs.openFiles([jsonFileAt(file)]);
    router.setParams({ file: undefined });
  }, [file]);
  const wide = useWindowDimensions().width >= WIDE;

  return (
    <ScrollView testID="pack-screen" keyboardShouldPersistTaps="handled" contentContainerStyle={styles.screen}>
      <Text style={styles.current}>Current pack: {pack.manifest.name}</Text>
      <Text style={styles.detail}>{pack.file ? `${pack.file}, opened from a file` : pack.url}</Text>

      <Text style={styles.heading}>Bundled packs</Text>
      <View style={styles.row}>
        {BUNDLED_PACKS.map((p) => (
          <Button
            key={p.url}
            label={`Use ${p.manifest.name}`}
            selected={p.url === pack.url}
            onPress={() => {
              setUrl(p.url);
              void packs.choose(p);
            }}
          />
        ))}
      </View>

      {own.length > 0 && <Text style={styles.heading}>Your packs</Text>}
      {own.map((p) => {
        const from = <Text style={[styles.detail, styles.from]}>{p.file ?? p.url}</Text>;
        return (
          <View key={p.url} testID="own-pack" style={styles.own}>
            <View style={[styles.row, styles.ownRow]}>
              <Button
                label={`Use ${p.manifest.name}`}
                selected={p.url === pack.url}
                onPress={() => {
                  if (!p.file) setUrl(p.url);
                  void packs.choose(p);
                }}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove ${p.manifest.name}`}
                onPress={() => void packs.remove(p)}
                style={styles.remove}>
                <Text style={styles.removeText}>Remove</Text>
              </Pressable>
              {wide && from}
            </View>
            {!wide && from}
          </View>
        );
      })}

      <Text style={styles.heading}>From a file</Text>
      <Text style={styles.detail}>
        A notation saved by the Configurator (.json), or a pack&apos;s manifest.json and its config, chosen together.
      </Text>
      <Button label="Open a file" onPress={() => void packs.openFile()} />
      {fileError && (
        <Text accessibilityRole="alert" testID="file-error" style={styles.error}>
          Could not open {fileError}
        </Text>
      )}

      <Text style={styles.heading}>Pack URL</Text>
      <TextInput
        accessibilityLabel="Pack URL"
        value={url}
        onChangeText={setUrl}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        style={styles.input}
      />
      <View style={styles.row}>
        {PACK_URLS.map((p) => (
          <Button key={p.url} label={p.name} onPress={() => setUrl(p.url)} />
        ))}
      </View>
      <Button
        label={loading ? 'Loading…' : 'Load'}
        disabled={loading || url.trim() === ''}
        onPress={() => void packs.load(url)}
      />
      {error && (
        <Text accessibilityRole="alert" testID="pack-error" style={styles.error}>
          Could not load that pack: {error}
        </Text>
      )}
    </ScrollView>
  );
}

/** A button, blue where it is the option chosen; `selected` is left out of one that is no option. */
function Button({
  label,
  selected,
  disabled,
  onPress,
}: {
  label: string;
  selected?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      // Said in a browser too, where react-native-web passes no accessibilityState on.
      aria-selected={selected}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, selected && styles.selected, disabled && styles.disabled]}>
      <Text style={[styles.buttonText, selected && styles.selectedText]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { gap: 12, padding: 16 },
  current: { fontSize: 20, fontWeight: '600' },
  detail: { fontSize: 14, color: '#555555' },
  heading: { fontSize: 16, fontWeight: '600', marginTop: 12 },
  input: { borderWidth: 1, borderColor: '#bbbbbb', borderRadius: 8, padding: 10, fontSize: 16 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  own: { gap: 6 },
  ownRow: { alignItems: 'center' },
  from: { flexShrink: 1 },
  remove: { paddingHorizontal: 8, paddingVertical: 10 },
  removeText: { fontSize: 16, fontWeight: '600', color: '#1a73e8' },
  button: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#e8e8e8',
  },
  selected: { backgroundColor: '#1e88e5' },
  disabled: { opacity: 0.5 },
  buttonText: { fontSize: 16, fontWeight: '600' },
  selectedText: { color: '#ffffff' },
  error: { color: '#b00020', fontSize: 15 },
});
