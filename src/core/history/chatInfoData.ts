import type { Pins, Unread } from '../chat/types.ts';
import type { StoredChatInfo } from './types.ts';

type Parts = { waiting: string[]; unread: Unread | undefined; pins: Pins | undefined };

// A chat's own record as saved (see ChatInfoRow), or null when it has nothing to keep.
export const chatInfoData = ({ waiting, unread, pins }: Parts): string | null => {
  const info: StoredChatInfo = {
    ...(waiting.length ? { waiting } : {}),
    ...(unread ? { unread } : {}),
    ...(pins ? { pins } : {}),
  };

  return Object.keys(info).length ? JSON.stringify(info) : null;
};
