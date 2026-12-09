import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { BUNDLED_PACKS, PACK_URLS, packs, usePack } from '@/pack/packStore';

/**
 * Choose the notation pack: one bundled with the app, or one loaded by URL;
 * a pack that fails to load leaves the current one in use. It scrolls, so a
 * short window reaches Load and the error under it; a tap on a button reaches
 * it with the field's keyboard up.
 */
export default function PackScreen() {
  const { pack, error, loading } = usePack();
  const [url, setUrl] = useState(pack.url);

  return (
    <ScrollView testID="pack-screen" keyboardShouldPersistTaps="handled" contentContainerStyle={styles.screen}>
      <Text style={styles.current}>Current pack: {pack.manifest.name}</Text>
      <Text style={styles.detail}>{pack.url}</Text>

      <Text style={styles.heading}>Bundled packs</Text>
      <View style={styles.row}>
        {BUNDLED_PACKS.map((p) => (
          <Button
            key={p.url}
            label={`Use ${p.manifest.name}`}
            onPress={() => {
              setUrl(p.url);
              void packs.choose(p);
            }}
          />
        ))}
      </View>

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

function Button({ label, disabled, onPress }: { label: string; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, disabled && styles.disabled]}>
      <Text style={styles.buttonText}>{label}</Text>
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
  button: {
    alignSelf: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#e8e8e8',
  },
  disabled: { opacity: 0.5 },
  buttonText: { fontSize: 16, fontWeight: '600' },
  error: { color: '#b00020', fontSize: 15 },
});
