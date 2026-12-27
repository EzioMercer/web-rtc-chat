import { DEFAULT_FORMATS } from '../format/config.ts';
import { EchoGuardSetting, type NotificationSettings, type SettingsState } from './types.ts';

export const DEFAULT_NOTIFICATIONS: NotificationSettings = {
  sound: true,
  banner: true,
  system: false,
  names: false,
  text: false,
};

// A new device's settings, and what a missing or unreadable one falls back to (see loadSettings).
export const DEFAULT_SETTINGS: SettingsState = {
  echoGuard: EchoGuardSetting.Auto,
  formats: DEFAULT_FORMATS,
  map: null,
  skipKnownFiles: false,
  pauseUnseenVideo: true,
  tellSeen: true,
  letDelete: false,
  notifications: DEFAULT_NOTIFICATIONS,
  sendSmaller: true,
};
