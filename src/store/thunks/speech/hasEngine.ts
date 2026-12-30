import { LANGUAGE_FILE, VOICE_FILE } from '../../../core/speech/config.ts';

// Whether these files (by name) have what every language needs, so a sound's language can at least be heard.
export const hasEngine = (here: ReadonlySet<string>): boolean => here.has(VOICE_FILE) && here.has(LANGUAGE_FILE);
