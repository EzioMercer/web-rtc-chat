// Echo guard: auto (on only in browsers known to cause echo), on or off. The starting value for each call; the
// call's own button can change it for that call.
// Saved or sent as numbers: never change a value; add new ones at the end.
export enum EchoGuardSetting {
  Auto = 0,
  On = 1,
  Off = 2,
}

// Settings of this device, saved encrypted with the contacts (nowhere in Temporary mode). Device-specific on purpose:
// echo and formats depend on the device, so they are never synced or put in backups. Only `tellSeen` is, as what our
// contacts learn about us must not change unnoticed on a new device.
export type SettingsState = {
  echoGuard: EchoGuardSetting;
  formats: Formats;
  // Which map the location windows show; null until chosen (the drawn one, with a hint that a real one exists).
  map: MapChoice | null;
  // A file whose content this device has from another chat isn't sent again: its sender is told we have it (see
  // receiveFile), which tells them we had that file. Off by default; files exchanged with the same contact skip
  // anyway, as that tells them nothing.
  skipKnownFiles: boolean;
  // In a call, the other side's app is asked for no video while nobody looks at this one (see tellWatching). On by
  // default.
  pauseUnseenVideo: boolean;
  // All our contacts are told which of their messages we have seen (see SeenSignal), or nobody, but for the exceptions
  // to that (Permission.ReadMarks). Whoever isn't told never is, also not later, nor hears of this choice; we still see
  // what they tell us. On by default.
  tellSeen: boolean;
  // All our contacts may delete our messages from this device too, one or a few at a time (their Delete for everyone),
  // or nobody, but for the exceptions to that (Permission.DeleteOurs). Each is told whether they may, so it is offered
  // only when it works, and each such request is checked as it comes (see receiveDelete). Delete chat for everyone
  // doesn't ask it: a whole chat gone changes nobody's words, a message taken out of it can. Off by default, also on a
  // new device: it isn't in backups.
  letDelete: boolean;
  // Photos and videos chosen are sent in a lower resolution (see core/media/smaller), as last chosen in the Send files
  // window. On by default.
  sendSmaller: boolean;
  notifications: NotificationSettings;
  speech: SpeechSettings;
};

// How this device writes out what is said in voice messages (see core/speech). Nothing of it goes on before the user
// first asked for a text and agreed to the download.
export type SpeechSettings = {
  // Which are written out by themselves.
  writeOut: WriteOut;
  // One at a time, however many this device could do at once (see workerLimit).
  saveBattery: boolean;
  // By themselves only while the device charges (only where the browser says whether it does).
  onlyCharging: boolean;
};

// Which messages are written out without being asked for: none, voice messages, or round video messages too. Saved as
// numbers, as above.
export enum WriteOut {
  Off = 0,
  Voice = 1,
  VoiceAndVideo = 2,
}

// How this device tells what is new while the app is open (see features/notifications). Looking at the app: its own
// banner, while the chat list isn't on screen. In another tab or program: the system's notifications, never both.
export type NotificationSettings = {
  // A short sound with a new message (calls ring anyway).
  sound: boolean;
  banner: boolean;
  // Also needs the browser's permission, asked for when this is turned on (see noticeAccess).
  system: boolean;
  // Whose they are, and a message's words: neither unless chosen, as others may see the screen and the system may
  // keep old notifications outside our encryption.
  names: boolean;
  text: boolean;
};

// The map in the location windows: drawn by the app (made-up streets, nothing downloaded), or the real map
// (downloaded from OpenFreeMap and saved on this device). Bubbles in chats are always drawn. Saved as numbers, as
// above.
export enum MapChoice {
  Drawn = 0,
  Real = 1,
}

// How times are written: as the device does (its 12 or 24 hours, in the app's language), 13:05, 1:05 PM, 01:05 PM,
// or the user's own pattern. Saved as numbers: never change a value; add new ones at the end.
export enum TimeFormat {
  Auto = 0,
  H24 = 1,
  H12 = 2,
  H12Padded = 3,
  Custom = 4,
}

// How dates are written: as the app's language does, 29 February 2026, February 29, 2026, 2026 February 29, or the
// user's own pattern. Month and weekday names are always in the app's language. Saved as numbers, as above.
export enum DateFormat {
  Auto = 0,
  DayMonthYear = 1,
  MonthDayYear = 2,
  YearMonthDay = 3,
  Custom = 4,
}

// Which digits numbers are written with, for languages that have their own (Arabic ٠١٢, Bengali ০১২, Hindi ०१२):
// the browser's usual ones for the language, 0-9, or the language's own. Saved as numbers, as above.
export enum Digits {
  Auto = 0,
  Latin = 1,
  Native = 2,
}

// The day a calendar's weeks start on: as the device's region does, or a chosen one. Saved as numbers, as above;
// a day's number is its ISO weekday (Monday 1 to Sunday 7).
export enum WeekStart {
  Auto = 0,
  Monday = 1,
  Tuesday = 2,
  Wednesday = 3,
  Thursday = 4,
  Friday = 5,
  Saturday = 6,
  Sunday = 7,
}

// How this device writes times, dates and numbers, and where its weeks start. The patterns are kept while another
// choice is made, so going back to Custom finds them again.
export type Formats = {
  time: TimeFormat;
  timePattern: string;
  date: DateFormat;
  datePattern: string;
  digits: Digits;
  weekStart: WeekStart;
};
