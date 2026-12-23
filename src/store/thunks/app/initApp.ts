import { readMeta } from '../../../core/identity/readMeta.ts';
import { claimTab } from '../../../core/tab/claimTab.ts';
import { lockedFound, otherTabFound, setupNeeded } from '../../app/appSlice.ts';
import { AppPhase } from '../../app/types.ts';
import type { AppThunk } from '../../store.ts';
import { startLanguage } from './startLanguage.ts';
import { takeInviteFromUrl } from './takeInviteFromUrl.ts';
import { unlockApp } from './unlockApp.ts';
import { startTheme } from '../theme/startTheme.ts';
import { startTime } from '../time/startTime.ts';
import { ProtectionMode } from '../../../core/identity/types.ts';

// On page load: first launch, locked identity, or (no protection) unlocked right away.
export const initApp = (): AppThunk<Promise<void>> => async (dispatch, getState) => {
  takeInviteFromUrl();
  dispatch(startTheme());
  await dispatch(startLanguage());
  await claimTab(() => dispatch(otherTabFound()));
  dispatch(startTime());

  const meta = await readMeta();

  if (!meta) {
    dispatch(setupNeeded());
  } else if (meta.mode === ProtectionMode.Device) {
    await dispatch(unlockApp());

    // It didn't open (the saved data couldn't be read): the unlock screen says why, to try again or start over.
    if (getState().app.phase !== AppPhase.Ready) {
      dispatch(lockedFound(meta.mode));
    }
  } else {
    dispatch(lockedFound(meta.mode));
  }
};
