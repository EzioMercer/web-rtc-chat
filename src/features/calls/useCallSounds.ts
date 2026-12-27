import { useEffect } from 'react';
import { startRinging, stopRinging, Ring } from '../../core/sound/ringtone.ts';
import { soundEngine } from '../../core/sound/soundEngine.ts';
import { useAppSelector } from '../../store/useAppSelector.ts';
import { CallStatus } from '../../store/call/types.ts';

// Rings for an incoming call, and plays the ringback tone while we're calling someone.
export const useCallSounds = () => {
  const status = useAppSelector(state => state.call.status);

  useEffect(() => soundEngine.unlock(), []);

  useEffect(() => {
    if (status === CallStatus.Incoming || status === CallStatus.Outgoing) {
      startRinging(status === CallStatus.Incoming ? Ring.Incoming : Ring.Outgoing);
    }

    return stopRinging;
  }, [status]);
};
