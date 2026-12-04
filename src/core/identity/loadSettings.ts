import { DEFAULT_SETTINGS } from '../../store/settings/settingsSlice.ts';
import { checkPattern } from '../format/checkPattern.ts';
import { DEFAULT_FORMATS } from '../format/config.ts';
import {
  DateFormat,
  Digits,
  EchoGuardSetting,
  type Formats,
  MapChoice,
  type SettingsState,
  TimeFormat,
} from '../../store/settings/types.ts';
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
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
};
