import { type FileMessage, FileStatus, MessageKind, NoteType } from '../../../core/chat/types.ts';
import { isSaving } from '../../../core/history/isSaving.ts';
import { memorySpeech } from '../../../core/speech/memorySpeech.ts';
import { SpeechState } from '../../../core/speech/SpeechState.ts';
import { data } from '../../../core/storage/data.ts';
import type { SpeechCount } from '../../../core/storage/engineTypes.ts';
import type { AppThunk } from '../../store.ts';
import { savesChat } from '../search/savesChat.ts';
import { noteKey } from './noteKey.ts';

// How far the writing out is, of voice messages (`videos`: and round video messages): how many there are, how many are
// done (also those that can't be written out, or whose text was removed), how many have a text (`written`), and how
// many wait for a language that isn't here.
export type SpeechProgress = { all: number; done: number; written: number; missing: Record<string, number> };

export const speechProgress = (videos: boolean): AppThunk<Promise<SpeechProgress>> => async (dispatch, getState) => {
  const saved = isSaving() ? await data.speechCounts() : [];
  // Those of the chats that aren't saved.
  const loaded = Object.entries(getState().chat).filter(([key]) => !dispatch(savesChat(key)))
    .flatMap(([chat, { messages }]) => messages
      .filter((message): message is FileMessage => message.kind === MessageKind.File && message.note !== undefined
        && message.status === FileStatus.Done)
      .map(({ id, note }): SpeechCount => {
        const { state = null, language = '' } = memorySpeech.get(noteKey({ chat, id })) ?? {};

        return { state, language, video: note?.type === NoteType.Video, count: 1 };
      }));
  const progress: SpeechProgress = { all: 0, done: 0, written: 0, missing: {} };

  [...saved, ...loaded].filter(({ video }) => videos || !video).forEach(({ state, language, count }) => {
    progress.all += count;

    if (state === SpeechState.Missing) {
      progress.missing[language] = (progress.missing[language] ?? 0) + count;
    } else if (state !== null) {
      progress.done += count;
      progress.written += state === SpeechState.Written ? count : 0;
    }
  });

  return progress;
};
