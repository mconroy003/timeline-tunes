import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';

// `useAudioPlayer` recreates the underlying player whenever `source` changes,
// so passing the round's preview_url straight through gives us "load the new
// song" for free — no manual load/unload bookkeeping needed here.
export function useAudioPreview(previewUrl: string | null) {
  const player = useAudioPlayer(previewUrl ?? null);
  const status = useAudioPlayerStatus(player);

  const play = () => {
    player.seekTo(0);
    player.play();
  };

  const pause = () => {
    player.pause();
  };

  return {
    play,
    pause,
    isPlaying: status.playing,
    isLoaded: status.isLoaded,
    didJustFinish: status.didJustFinish,
  };
}
