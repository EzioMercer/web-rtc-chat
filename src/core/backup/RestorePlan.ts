export type RestorePlan = {
  // Backup chats to restore. A contact on this device with the same id is replaced by the backup's, and so are Notes
  // (NOTES_KEY).
  include: Set<string>;
  // Restore files and voice/video messages too.
  media: boolean;
  // Contacts on this device to delete (their name clashed with one from the backup, and the backup's was kept).
  remove: Set<string>;
};
