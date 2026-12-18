type AudioStopper = () => void;

const audioStoppers = new Map<string, AudioStopper>();
let activeAudioChannel: string | null = null;

export function registerAudioChannel(
  channelId: string,
  stopFn: AudioStopper,
): () => void {
  audioStoppers.set(channelId, stopFn);
  return () => {
    audioStoppers.delete(channelId);
    if (activeAudioChannel === channelId) {
      activeAudioChannel = null;
    }
  };
}

export function claimAudioChannel(channelId: string): void {
  activeAudioChannel = channelId;
  for (const [id, stop] of audioStoppers.entries()) {
    if (id !== channelId) {
      try {
        stop();
      } catch {
        // Ignore stopper cleanup failures
      }
    }
  }
}

export function releaseAudioChannel(channelId: string): void {
  if (activeAudioChannel === channelId) {
    activeAudioChannel = null;
  }
}
