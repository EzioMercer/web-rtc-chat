import { type RestorePlan, restoreBackup } from '../../../core/backup/restoreBackup.ts';
import { removeLostContent } from '../../../core/history/removeLostContent.ts';
import { isSaving } from '../../../core/history/isSaving.ts';
import { contactKeys } from '../../../core/identity/contactKeys.ts';
import { createIdentity } from '../../../core/identity/createIdentity.ts';
import type { ProtectionChoice } from '../../../core/identity/types.ts';
import { vault } from '../../../core/identity/vault.ts';
import { data } from '../../../core/storage/data.ts';
import { storageUsage } from '../../../core/storage/storageUsage.ts';
import { keepScreenOn } from '../../../utils/keepScreenOn.ts';
import { backupEnded, backupStarted } from '../../backup/backupSlice.ts';
import { historyLoaded } from '../../chat/chatSlice.ts';
import { contactsLoaded } from '../../contacts/contactsSlice.ts';
import { tellSeenChosen } from '../../settings/settingsSlice.ts';
import { profileRestored } from '../../profile/profileSlice.ts';
import type { AppThunk } from '../../store.ts';
import { errorMessage } from '../app/errorMessage.ts';
import { loadSavedChats } from '../app/loadSavedChats.ts';
import { backupRun } from './backupRun.ts';
import { goOffline } from './goOffline.ts';
import { goOnline } from './goOnline.ts';
import { settleTimes } from '../time/settleTimes.ts';
import { progressReporter } from './progressReporter.ts';
import type { TextRef } from '../../../core/i18n/types.ts';
import { restoredProfile } from '../../profile/restoredProfile.ts';

// Room to spare beyond the backup's size: storage needs a little more than the file.
const SPACE_MARGIN = 1.1;

// Forgets a new identity whose restore failed, so the setup screen starts clean (what it saved is deleted when the
// next identity is made).
const forgetIdentity = () => {
  data.close();
  vault.mode = null;
  vault.meta = null;
  vault.vaultKey = null;
  vault.wrapKey = null;
  contactKeys.clear();
};

// Restores chats from a backup opened with readBackupPreview. On the setup screen `fresh` is the protection for
// the new identity, which is created first and saved only if the restore works (then openRestored opens the app).
// The app is offline meanwhile.
// Resolves with an error message, or null when it worked.
export const importBackup = (
  file: Blob,
  key: CryptoKey,
  plan: RestorePlan,
  fresh: ProtectionChoice | null,
): AppThunk<Promise<TextRef | null>> => async (dispatch, getState) => {
  if (fresh) {
    try {
      await createIdentity(fresh, false);
    } catch (err) {
      forgetIdentity();

      return errorMessage(err);
    }
  }

  const space = isSaving() ? await storageUsage() : null;

  if (space && space.free < file.size * SPACE_MARGIN) {
    if (fresh) {
      forgetIdentity();
    }

    return { key: 'restore.noSpace', values: { size: { bytes: file.size * SPACE_MARGIN - space.free } } };
  }

  const controller = new AbortController();
  const release = await keepScreenOn();
  let error: TextRef | null = null;

  backupRun.controller = controller;
  dispatch(backupStarted({ title: 'backup.restoring', total: file.size }));

  try {
    if (!fresh) {
      await dispatch(goOffline());
    }

    const { contacts, chat } = getState();
    const result = await restoreBackup(
      file,
      key,
      plan,
      { contacts: contacts.list },
      progressReporter(dispatch),
      controller.signal,
    );

    dispatch(contactsLoaded(result.contacts));

    const { profile } = getState();
    const restored = restoredProfile(profile, result.profile);

    if (restored !== profile) {
      dispatch(profileRestored(restored));
    }

    if (isSaving()) {
      await dispatch(loadSavedChats());
      removeLostContent().catch((err: unknown) => console.warn('Leftover files go after the next unlock', err));
    } else {
      const replaced = new Set([...plan.include, ...plan.remove]);

      const keep = <T>(record: Record<string, T>) => Object.fromEntries(
        Object.entries(record).filter(([id]) => !replaced.has(id)),
      );

      dispatch(historyLoaded({
        conversations: { ...keep(chat.conversations), ...result.conversations },
        unread: keep(chat.unread),
        waiting: { ...keep(chat.waiting), ...result.waiting },
        pins: { ...keep(chat.pins), ...result.pins },
        // Not in backups, like the changes of pins still to send: a restored chat sends nothing old.
        telling: keep(chat.telling),
        // Kept only in memory: whole.
        gaps: {},
      }));
    }

    // Off in the backup: off here too. A restore never turns it on.
    if (!result.tellSeen) {
      dispatch(tellSeenChosen(false));
    }

    dispatch(settleTimes());
  } catch (err) {
    error = controller.signal.aborted ? { key: 'restore.stopped' } : errorMessage(err);
  } finally {
    backupRun.controller = null;
    release();
    dispatch(backupEnded());
  }

  if (!fresh) {
    await dispatch(goOnline());
  } else if (error) {
    forgetIdentity();
  }

  return error;
};
