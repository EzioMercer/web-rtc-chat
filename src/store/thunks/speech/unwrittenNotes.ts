import { type FileMessage, FileStatus, MessageKind, NoteType } from '../../../core/chat/types.ts';
import { fileIndex } from '../../../core/history/fileIndex.ts';
import { historyState } from '../../../core/history/historyState.ts';
import { isSaving } from '../../../core/history/isSaving.ts';
import { memoryFiles } from '../../../core/history/memoryFiles.ts';
import { WriteOut } from '../../../core/settings/types.ts';
import { memorySpeech } from '../../../core/speech/memorySpeech.ts';
import { SpeechState } from '../../../core/speech/SpeechState.ts';
import { data } from '../../../core/storage/data.ts';
import type { AppThunk } from '../../store.ts';
import { savesChat } from '../search/savesChat.ts';
import { noteKey } from './noteKey.ts';

// A message whose words are to be written out, and its file. `num`: of a saved one, see UnwrittenRow.
export type Unwritten = {
  chat: string;
  id: string;
  num: number | null;
  file: { id: string; size: number; mime: string };
};

// How many saved ones are looked up at once.
const PAGE = 50;

// The next messages to be written out by themselves, newest first, in these `languages` (those here): first of the
// chats that aren't saved, which are all loaded, then of the saved ones, those below number `before`. Without those
// whose sound isn't on this device yet. `next`: where to go on; null: nowhere.
export const unwrittenNotes = (
  languages: string[],
  before: number | null | undefined,
): AppThunk<Promise<{ notes: Unwritten[]; next: number | null }>> => async (dispatch, getState) => {
  const { chat, settings: { speech: { writeOut } } } = getState();
  const videos = writeOut === WriteOut.VoiceAndVideo;

  const isLeft = (key: string, file: FileMessage) => {
    const known = memorySpeech.get(noteKey({ chat: key, id: file.id }));

    return file.status === FileStatus.Done && !file.speech && (videos || file.note?.type === NoteType.Voice)
      && (!known || (known.state === SpeechState.Missing && languages.includes(known.language)))
      && memoryFiles.has(noteKey({ chat: key, id: file.id }));
  };

  // Once, at the beginning.
  const loaded: Unwritten[] = before !== undefined
    ? []
    : Object.entries(chat).filter(([key]) => !dispatch(savesChat(key))).flatMap(([key, { messages }]) => messages
        .filter((message): message is FileMessage => message.kind === MessageKind.File && message.note !== undefined
          && isLeft(key, message))
        .map(({ id, size, mime }) => ({ chat: key, id, num: null, file: { id, size, mime } }))
        .reverse());

  if (!isSaving() || !historyState.loaded) {
    return { notes: loaded, next: null };
  }

  const rows = await data.unwritten(languages, videos, before ?? null, PAGE);
  const saved = rows.flatMap(({ num, chat: key, id }): Unwritten[] => {
    const content = fileIndex.of(key, id);

    // The engine goes by the bytes, not by their type.
    return content ? [{ chat: key, id, num, file: { id, size: content.size, mime: '' } }] : [];
  });

  return { notes: [...loaded, ...saved], next: rows.length < PAGE ? null : rows[rows.length - 1].num };
};
