import { mayWriteOut } from '../../../core/speech/mayWriteOut.ts';
import { WriteOut } from '../../../core/settings/types.ts';
import { AppPhase } from '../../app/types.ts';
import { CallStatus } from '../../call/types.ts';
import type { AppThunk } from '../../store.ts';
import { hasEngine } from './hasEngine.ts';
import { writer } from './writer.ts';

// Whether voice messages may be written out by themselves now: chosen in Settings, with what is needed here, while
// the app is looked at, nobody is in a call, nothing is restored, and there is power.
export const mayWrite = (): AppThunk<boolean> => (_, getState) => {
  const { app, backup, call, settings: { speech: { writeOut, onlyCharging } }, speech: { here, paused } } = getState();

  return writeOut !== WriteOut.Off && !paused && here !== null && hasEngine(new Set(Object.keys(here)))
    && app.phase === AppPhase.Ready && !app.paused && !backup.cover
    && call.status === CallStatus.Idle && document.visibilityState === 'visible'
    && mayWriteOut(writer.power, onlyCharging);
};
