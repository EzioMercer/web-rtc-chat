import { chatOf } from '../../../core/chat/chatOf.ts';
import { messageById } from '../../../core/chat/messageById.ts';
import { MessageKind } from '../../../core/chat/types.ts';
import { fileIndex } from '../../../core/history/fileIndex.ts';
import type { NoteRef } from '../../speech/types.ts';
import type { AppThunk } from '../../store.ts';

// `recording`: a voice or round video message, short enough to be read whole.
type SoundFile = { id: string; size: number; mime: string; recording: boolean };

// A message's file, to be written out. Also of a film that plays in its tab while its chat isn't open here any more.
export const soundFile = ({ chat, id }: NoteRef): AppThunk<SoundFile | null> => (_, getState) => {
  const message = messageById(chatOf(getState().chat, chat).messages, id);

  if (message?.kind === MessageKind.File) {
    return { id, size: message.size, mime: message.mime, recording: message.note !== undefined };
  }

  const content = fileIndex.of(chat, id);

  return content ? { id, size: content.size, mime: '', recording: false } : null;
};
