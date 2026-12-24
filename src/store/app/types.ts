import type { Failure } from '../../core/failure/types.ts';
import type { TextRef } from '../../core/i18n/types.ts';
import type { ProtectionMode, StoredMode } from '../../core/identity/types.ts';

// loading: reading storage. setup: first launch. locked: waiting for the passkey or passphrase. ready: unlocked.
// otherTab: the app is open in another tab (see claimTab). failed: it couldn't start (see `failure`).
export enum AppPhase {
  Loading,
  Setup,
  Locked,
  Ready,
  OtherTab,
  Failed,
}

export type AppState = {
  phase: AppPhase;
  // Why the app couldn't start.
  failure: Failure | null;
  // Protection of the unlocked identity.
  mode: ProtectionMode | null;
  // Protection of the saved identity, while locked.
  lockedMode: StoredMode | null;
  busy: boolean;
  // What went wrong, said where it is shown (see errorMessage).
  error: TextRef | null;
  // Offline on purpose while a backup is made or restored: no relays, no connections (see goOffline).
  paused: boolean;
  // The browser says this device has a network. It is sure only when it says no: "online" may still mean a Wi-Fi
  // without internet, so then we just try.
  online: boolean;
  // The language picked in the app (a code like "ru"), or null to follow the device.
  chosenLanguage: string | null;
  // The language shown, its file loaded: the chosen one, else the device's (see pickLanguage).
  language: string;
  // The languages downloaded to this device, besides English (built in): they switch at once, also offline.
  languages: string[];
  // A language being downloaded, to show it while it comes.
  languageLoading: string | null;
  // A language whose download failed, to say so where it was chosen.
  languageFailed: string | null;
  // Saved files being copied to faster storage in the background (see moveSavedFiles): bytes done of total.
  filesMoving: { done: number; total: number } | null;
  // How far the device clock is from the world's time (ms, positive when it is behind), as the last time check said;
  // null before any check on this device (see core/time).
  clockOff: number | null;
};
