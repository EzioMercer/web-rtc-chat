import type { MapList } from '../map/mapStore.ts';
import type { CollectedBackup } from './collectBackup.ts';

// How much there is to write, in bytes before encryption: what the progress bar counts.
export const backupWork = ({ chats, contents }: CollectedBackup, map: MapList | null) => (
  chats.reduce((sum, { work }) => sum + work, 0)
  + contents.reduce((sum, { size }) => sum + size, 0)
  + Object.values(map?.pieces ?? {}).reduce((sum, { size }) => sum + size, 0)
);
