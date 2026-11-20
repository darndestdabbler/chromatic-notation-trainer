import { appTitle } from '@cnt/core';
import { Stack } from 'expo-router';

export default function RootLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: appTitle }} />
      <Stack.Screen name="exercise" options={{ title: 'Exercise' }} />
    </Stack>
  );
}
