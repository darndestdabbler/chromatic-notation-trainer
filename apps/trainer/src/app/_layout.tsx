import { appTitle } from '@cnt/core';
import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { packs } from '@/pack/packStore';
import { programs } from '@/program/programStore';
import { settings } from '@/settings/settingsStore';

/**
 * On the phone a file that starts the trainer opens the pack screen (+native-intent.tsx) over the practice screen, so
 * there is a way back to it. On the web each page opens alone, by its own address.
 */
export const unstable_settings = Platform.OS === 'web' ? {} : { anchor: 'index' };

export default function RootLayout() {
  // Read back what this device kept: the settings, the last good pack and the teacher's program.
  useEffect(() => {
    void settings.restore();
    void packs.restore();
    void programs.restore();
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
