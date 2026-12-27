import { readMeta } from '../../../core/identity/readMeta.ts';
import { failureOf } from '../../../core/failure/failureOf.ts';
import { contentArrivals } from '../../../core/history/contentArrivals.ts';
import { systemNotices } from '../../../core/notifications/systemNotices.ts';
import { forgetFresh } from '../../../core/update/forgetFresh.ts';
import { appStarted } from '../../../core/worker/appStarted.ts';
import { claimTab } from '../../../core/tab/claimTab.ts';
import { lockedFound, otherTabFound, setupNeeded, startFailed } from '../../app/appSlice.ts';
import { AppPhase } from '../../app/types.ts';
import type { AppThunk } from '../../store.ts';
import { filesArrived } from '../backup/filesArrived.ts';
import { startLanguage } from './startLanguage.ts';
import { takeInviteFromUrl } from './takeInviteFromUrl.ts';
import { unlockApp } from './unlockApp.ts';
import { startTheme } from '../theme/startTheme.ts';
import { startTime } from '../time/startTime.ts';
import { ProtectionMode } from '../../../core/identity/types.ts';

// First launch, locked identity, or (no protection) unlocked right away.
const start = (): AppThunk<Promise<void>> => async (dispatch, getState) => {
  takeInviteFromUrl();
  dispatch(startTheme());
  await dispatch(startLanguage());
  await claimTab(() => dispatch(otherTabFound()));
  // Left from the last time the app was open (closed, or locked): they are about a page that is gone.
  systemNotices.close().catch(() => undefined);
  dispatch(startTime());
  contentArrivals.listen(files => dispatch(filesArrived(files)));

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

// On page load. If anything keeps the app from starting, the screen says so instead of staying blank.
export const initApp = (): AppThunk<Promise<void>> => async (dispatch, getState) => {
  try {
    await dispatch(start());
    forgetFresh();
    appStarted().catch(() => undefined);
  } catch (err) {
    console.error('The app could not start', err);

    // An error after the chats already showed leaves them there.
    if (getState().app.phase !== AppPhase.Ready) {
      dispatch(startFailed(failureOf(err)));
    }
  }
};
