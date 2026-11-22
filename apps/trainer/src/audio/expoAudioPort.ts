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

/** Sets the audio mode once, before the first sound or on preload, whichever comes first. */
function setModeOnce(): void {
  if (modeSet) return;
  modeSet = true;
  // Sound even with the phone's silent switch on: the student asked for it.
  void setAudioModeAsync({ playsInSilentMode: true });
}

/** AudioPort through expo-audio, which runs in Expo Go and on the web. */
export const expoAudioPort: AudioPort = {
  preload(samples) {
    setModeOnce();
    samples.forEach(playerFor);
  },
  play(sample, rate) {
    setModeOnce();
    const player = playerFor(sample);
    player.setPlaybackRate(rate);
    void player.seekTo(0);
    player.play();
  },
};
