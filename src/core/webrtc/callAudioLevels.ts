import { readAudioLevels, type AudioLevels } from './readAudioLevels.ts';
import { sessions } from './state.ts';

// The sound levels of the call with `key` (see readAudioLevels); null when there is no connection.
export const callAudioLevels = (key: string): Promise<AudioLevels> | null => {
  const session = sessions.get(key);

  return session ? readAudioLevels(session) : null;
};
