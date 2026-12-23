import type { Pins, Seen, Unread } from '../chat/types.ts';
import type { StoredChatInfo } from './types.ts';

type Parts = { waiting: string[]; unread: Unread | undefined; pins: Pins | undefined; seen: Seen | undefined };

// A chat's own record as saved (see ChatInfoRow), or null when it has nothing to keep.
export const chatInfoData = ({ waiting, unread, pins, seen }: Parts): string | null => {
  const info: StoredChatInfo = {
    ...(waiting.length ? { waiting } : {}),
    ...(unread ? { unread } : {}),
    ...(pins ? { pins } : {}),
    ...(seen ? { seen } : {}),
  };

  return Object.keys(info).length ? JSON.stringify(info) : null;
};
