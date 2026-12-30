import { DEFAULT_NOTIFICATIONS, DEFAULT_SETTINGS, DEFAULT_SPEECH } from '../settings/config.ts';
import { checkPattern } from '../format/checkPattern.ts';
import { DEFAULT_FORMATS } from '../format/config.ts';
import {
  DateFormat,
  Digits,
  EchoGuardSetting,
  type Formats,
  MapChoice,
  type NotificationSettings,
  type SettingsState,
  type SpeechSettings,
  TimeFormat,
  WeekStart,
  WriteOut,
} from '../settings/types.ts';
import { ValueName } from '../storage/engineTypes.ts';
import { readValue } from '../storage/readValue.ts';

const toEchoGuard = (value: unknown): EchoGuardSetting => (
  Object.values(EchoGuardSetting).includes(value as EchoGuardSetting)
    ? value as EchoGuardSetting
    : DEFAULT_SETTINGS.echoGuard
);

// A saved choice of `values`, else the default.
const oneOf = <T>(values: object, value: unknown, fallback: T): T => (
  Object.values(values).includes(value) ? value as T : fallback
);

const toPattern = (value: unknown, isTime: boolean, fallback: string) => (
  typeof value === 'string' && !checkPattern(value, isTime) ? value : fallback
);

const toFormats = (saved: Partial<Formats> = {}): Formats => ({
  time: oneOf(TimeFormat, saved.time, DEFAULT_FORMATS.time),
  timePattern: toPattern(saved.timePattern, true, DEFAULT_FORMATS.timePattern),
  date: oneOf(DateFormat, saved.date, DEFAULT_FORMATS.date),
  datePattern: toPattern(saved.datePattern, false, DEFAULT_FORMATS.datePattern),
  digits: oneOf(Digits, saved.digits, DEFAULT_FORMATS.digits),
  weekStart: oneOf(WeekStart, saved.weekStart, DEFAULT_FORMATS.weekStart),
});

const toNotifications = (saved: Partial<NotificationSettings> = {}): NotificationSettings => {
  const { sound, banner, system, names, text } = DEFAULT_NOTIFICATIONS;

  const chosen = (value: unknown, fallback: boolean) => (typeof value === 'boolean' ? value : fallback);

  return {
    sound: chosen(saved.sound, sound),
    banner: chosen(saved.banner, banner),
    system: chosen(saved.system, system),
    names: chosen(saved.names, names),
    text: chosen(saved.text, text),
  };
};

const toSpeech = (saved: Partial<SpeechSettings> = {}): SpeechSettings => ({
  writeOut: oneOf(WriteOut, saved.writeOut, DEFAULT_SPEECH.writeOut),
  saveBattery: saved.saveBattery === true,
  onlyCharging: saved.onlyCharging === true,
});

// This device's saved settings, once the identity is unlocked. Anything missing, unreadable or unknown falls back to
// the default.
export const loadSettings = async (): Promise<SettingsState> => {
  try {
    const saved = await readValue<Partial<SettingsState>>(ValueName.Settings);

    if (!saved) {
      return DEFAULT_SETTINGS;
    }

    return {
      echoGuard: toEchoGuard(saved.echoGuard),
      formats: toFormats(saved.formats),
      map: oneOf(MapChoice, saved.map, DEFAULT_SETTINGS.map),
      skipKnownFiles: saved.skipKnownFiles === true,
      pauseUnseenVideo: saved.pauseUnseenVideo !== false,
      tellSeen: saved.tellSeen !== false,
      letDelete: saved.letDelete === true,
      notifications: toNotifications(saved.notifications),
      sendSmaller: saved.sendSmaller !== false,
      speech: toSpeech(saved.speech),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
};
