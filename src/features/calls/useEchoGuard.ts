import { useEffect } from 'react';
import { useStore } from 'react-redux';
import type { RootState } from '../../store/store.ts';
import { ECHO_SAMPLE_MS, GUARD_HANGOVER_MS, TALK_LEVEL } from '../../core/webrtc/echoConfig.ts';
import { callAudioLevels } from '../../core/webrtc/callAudioLevels.ts';
import { setTracksEnabled } from '../../core/webrtc/setTracksEnabled.ts';
import { TrackKind } from '../../core/webrtc/TrackKind.ts';

// Echo guard: while they talk, our microphone is off, so their voice coming out of our speaker can't go back to them
// as an echo. It opens again shortly after they stop. Runs only while `running` (a call, the guard on, not muted).
// It switches the microphone track itself, so they don't see us as "muted".
export const useEchoGuard = (key: string | null, running: boolean) => {
  const store = useStore<RootState>();

  useEffect(() => {
    if (!key || !running) {
      return undefined;
    }

    let lastTalk = 0;
    let closed = false;
    let busy = false;

    const setClosed = (close: boolean) => {
      if (close !== closed) {
        closed = close;
        setTracksEnabled(TrackKind.Audio, !close && store.getState().call.mic);
      }
    };

    const tick = async () => {
      const reading = busy ? null : callAudioLevels(key);

      if (!reading) {
        return;
      }

      busy = true;

      const levels = await reading.catch(() => null);
      const now = performance.now();

      busy = false;

      if (!levels) {
        setClosed(false);

        return;
      }

      if ((levels.remote ?? 0) >= TALK_LEVEL) {
        lastTalk = now;
      }

      setClosed(now - lastTalk < GUARD_HANGOVER_MS);
    };

    const timer = window.setInterval(() => void tick(), ECHO_SAMPLE_MS);

    return () => {
      window.clearInterval(timer);

      if (closed) {
        setTracksEnabled(TrackKind.Audio, store.getState().call.mic);
      }
    };
  }, [key, running, store]);
};
