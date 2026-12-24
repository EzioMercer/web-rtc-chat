import type { StoredChatInfo } from './types.ts';

// A chat's own record as saved (see ChatInfoRow), or null when it has nothing to keep.
export const chatInfoData = ({ waiting, unread, pins, telling }: StoredChatInfo): string | null => {
  const kept = Object.entries({ waiting, unread, pins, telling }).filter(([, part]) => Object.keys(part ?? {}).length);

  return kept.length ? JSON.stringify(Object.fromEntries(kept)) : null;
};
