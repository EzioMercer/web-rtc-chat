import type { Unread } from '../../store/chat/types.ts';
import { data } from '../storage/data.ts';
import { ValueName } from '../storage/engineTypes.ts';
import { setValue } from '../storage/setValue.ts';
import { historySaver } from './historySaver.ts';
import { historyState } from './historyState.ts';
import { isSaving } from './isSaving.ts';

// Saves what is unread in each chat, so it still shows after a reload (not while the saved chats couldn't be read:
// it would replace what they had).
export const saveUnread = (unread: Record<string, Unread>) => historySaver.run(async () => {
  if (isSaving() && historyState.loaded) {
    await data.write([setValue(ValueName.Unread, unread)]);
  }
});
