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
      {/* The practice screen draws its own title, with the menu beside it. */}
      <Stack.Screen name="index" options={{ title: appTitle, headerShown: false }} />
      <Stack.Screen name="pack" options={{ title: 'Notation pack' }} />
      <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      <Stack.Screen name="progress" options={{ title: 'Progress' }} />
      <Stack.Screen name="about" options={{ title: 'About' }} />
    </Stack>
  );
}
