import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

import type { AudioPort, SampleAsset } from './AudioPort';

/** One player per sample, made on preload or first use and kept. */
const players = new Map<SampleAsset, AudioPlayer>();
let modeSet = false;

function playerFor(sample: SampleAsset): AudioPlayer {
  let player = players.get(sample);
  if (!player) {
    player = createAudioPlayer(sample);
    // Off, so the rate shifts the pitch rather than only the speed.
    player.shouldCorrectPitch = false;
    players.set(sample, player);
  }
  return player;
}

/** AudioPort through expo-audio, which runs in Expo Go and on the web. */
export const expoAudioPort: AudioPort = {
  preload(samples) {
    samples.forEach(playerFor);
  },
  play(sample, rate) {
    if (!modeSet) {
      modeSet = true;
      // Sound even with the phone's silent switch on: the student asked for it.
      void setAudioModeAsync({ playsInSilentMode: true });
    }
    const player = playerFor(sample);
    player.setPlaybackRate(rate);
    void player.seekTo(0);
    player.play();
  },
};
