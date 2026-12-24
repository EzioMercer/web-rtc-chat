import { resetIdentity } from '../../../core/identity/resetIdentity.ts';
import { backupRun } from '../backup/backupRun.ts';

// Deletes the identity, contacts and chats from this device and starts again. A backup being made or restored stops
// first, so nothing of it is written after.
export const resetApp = async () => {
  await backupRun.stop();
  await resetIdentity();
  window.location.reload();
};
