// Idle; Starting: held, waiting for the microphone/camera; Recording: while the button is held; Locked: slid up, or
// started without holding (then also while the microphone starts), so it goes on until Send or Cancel.
export enum RecordPhase {
  Idle,
  Starting,
  Recording,
  Locked,
}
