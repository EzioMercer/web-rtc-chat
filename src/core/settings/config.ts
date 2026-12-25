import { DEFAULT_FORMATS } from '../format/config.ts';
import { EchoGuardSetting, type SettingsState } from './types.ts';

// A new device's settings, and what a missing or unreadable one falls back to (see loadSettings).
export const DEFAULT_SETTINGS: SettingsState = {
  echoGuard: EchoGuardSetting.Auto,
  formats: DEFAULT_FORMATS,
  map: null,
  skipKnownFiles: false,
  pauseUnseenVideo: true,
  tellSeen: true,
  letDelete: false,
};
