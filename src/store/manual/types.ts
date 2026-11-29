import type { SafetyEmoji } from '../../core/crypto/types.ts';
import type { TextRef } from '../../core/i18n/types.ts';

export enum ManualRole {
  None,
  Host,
  Client,
}

export enum ManualStatus {
  Idle,
  Generating,
  Waiting,
  Connecting,
  Connected,
  Disconnected,
  Failed,
}

// The manual connection: codes copied by hand, without contacts or relays.
export type ManualState = {
  role: ManualRole;
  status: ManualStatus;
  myCode: string;
  error: TextRef | null;
  // Safety code computed from both sides' certificate fingerprints, once connected.
  safetyCode: SafetyEmoji[] | null;
};
