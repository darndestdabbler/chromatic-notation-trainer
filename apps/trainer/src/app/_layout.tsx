import { appTitle } from '@cnt/core';
import { Stack } from 'expo-router';
import { useEffect } from 'react';

import { packs } from '@/pack/packStore';
import { settings } from '@/settings/settingsStore';

export default function RootLayout() {
  // Read back what this device kept: the settings and the last good pack.
  useEffect(() => {
    void settings.restore();
    void packs.restore();
  }, []);

  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: appTitle }} />
      <Stack.Screen name="exercise" options={{ title: 'Exercise' }} />
      <Stack.Screen name="pack" options={{ title: 'Notation pack' }} />
      <Stack.Screen name="settings" options={{ title: 'Settings' }} />
    </Stack>
  );
}
