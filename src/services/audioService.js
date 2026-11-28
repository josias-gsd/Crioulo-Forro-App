import { createAudioPlayer, setAudioModeAsync } from "expo-audio";

let currentPlayer = null;
let currentPlaybackSubscription = null;

const releaseCurrentPlayer = () => {
  currentPlaybackSubscription?.remove();
  currentPlaybackSubscription = null;

  if (currentPlayer) {
    currentPlayer.release();
    currentPlayer = null;
  }
};

const configureAudioAsync = async () => {
  await setAudioModeAsync({ playsInSilentMode: true });
};

const playSourceAsync = async (audioSource, options = {}) => {
  if (audioSource === null || audioSource === undefined || audioSource === "") {
    return false;
  }

  releaseCurrentPlayer();
  await configureAudioAsync();

  const player = createAudioPlayer(audioSource);
  currentPlayer = player;

  if (options.rate) {
    player.setPlaybackRate(options.rate);
  }

  let settled = false;
  const finish = (result) => {
    if (settled) return;
    settled = true;
    if (currentPlayer === player) {
      releaseCurrentPlayer();
    }
    result.resolve(result.value);
  };

  const playback = new Promise((resolve) => {
    currentPlaybackSubscription = player.addListener("playbackStatusUpdate", (status) => {
      options.onPlaybackStatusUpdate?.(status);

      if (status?.error) {
        finish({ resolve, value: false, status });
      } else if (status?.didJustFinish) {
        finish({ resolve, value: true, status });
      }
    });

    player.play();
  });

  // Keep the historical service contract: resolve when playback finishes.
  // The caller can still stop playback independently through stopCurrentAudioAsync().
  return playback;
};

export const playAudioAsync = (audioSource, options = {}) =>
  playSourceAsync(audioSource, options);

export const playRemoteAudioAsync = (audioSource, options = {}) =>
  playSourceAsync(audioSource, options);

export const stopCurrentAudioAsync = async () => {
  releaseCurrentPlayer();
  return true;
};
