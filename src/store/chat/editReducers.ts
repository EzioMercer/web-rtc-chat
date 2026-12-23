import type { PayloadAction } from '@reduxjs/toolkit';
import { applyEdit } from '../../core/chat/applyEdit.ts';
import { isMessageText } from '../../core/chat/isMessageText.ts';
import { messageById } from '../../core/chat/messageById.ts';
import { movePart } from '../../core/chat/movePart.ts';
import { type ChatState, type EditChange, MessageAuthor, MessageKind } from '../../core/chat/types.ts';
import type { Keyed } from './Keyed.ts';
import { linkable } from './linkable.ts';
import { track } from './track.ts';

// An edit of a text or caption (see Edits): ours as we make it, theirs as it comes.
export const editReducers = {
  // `v`: its edit number, the one after the message's last (anything else is left out: one already made, or one that
  // came out of turn). Ours keeps it, unconfirmed, to send (see EditStep). Without `v`, ours that never left (◷, or in
  // Notes): only its words change, as if written so, with no mark; it goes as it is now. The changes must fit the words
  // as they are, and leave words that could be sent (see isMessageText), or nothing changes. The replies to some of its
  // words move their places with them, in this same step (see movePart): the old words are gone after it. Those not
  // loaded are read first (see editMessage, receiveEdit).
  messageEdited: (
    state: ChatState,
    { payload }: PayloadAction<Keyed<{ id: string; changes: EditChange[]; v?: number; at: number }>>,
  ) => {
    const { key, id, changes, v, at } = payload;
    const list = state.conversations[key];
    const message = messageById(list, id);

    if (!list || (message?.kind !== MessageKind.Text && message?.kind !== MessageKind.File)) {
      return;
    }

    const ours = message.from === MessageAuthor.Me;
    const before = message.kind === MessageKind.Text ? message.text : message.caption;
    const after = before === undefined ? null : applyEdit(before, changes);

    // One shown as forwarded holds someone else's words: ours never edits one (see canEdit), so theirs is left too.
    if (after === null || !isMessageText(after) || after !== after.trim() || message.from === MessageAuthor.System
      || message.forwarded || (v === undefined ? !ours : v !== (message.edited ?? 0) + 1)) {
      return;
    }

    if (message.kind === MessageKind.Text) {
      message.text = after;
    } else {
      message.caption = after;
    }

    if (v !== undefined) {
      message.edited = v;
      message.editedAt = at;

      if (ours) {
        message.edits = [...message.edits ?? [], { v, changes }];
      }
    }

    message.replies?.forEach((replyId) => {
      const reply = messageById(list, replyId);

      if (linkable(reply) && reply.part) {
        reply.part = movePart(reply.part, changes);
      }
    });

    track(state, key, message);
  },
};
