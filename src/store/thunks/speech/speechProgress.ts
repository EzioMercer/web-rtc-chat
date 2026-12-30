import { spokenOf } from '../../../core/chat/spokenOf.ts';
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
// done (also those that can't be written out, or whose text was removed), and how many wait for a language that isn't
// here. `texts`: how many there are of anything said, videos' and sound files' captions too.
export type SpeechProgress = { all: number; done: number; texts: number; missing: Record<string, number> };

export const speechProgress = (videos: boolean): AppThunk<Promise<SpeechProgress>> => async (dispatch, getState) => {
  const saved = isSaving() ? await data.speechCounts() : [];
  // Those of the chats that aren't saved.
  const unsaved = Object.entries(getState().chat).filter(([key]) => !dispatch(savesChat(key)));
  const loaded = unsaved
    .flatMap(([chat, { messages }]) => messages
      .filter((message): message is FileMessage => message.kind === MessageKind.File && message.note !== undefined
        && message.status === FileStatus.Done)
      .map(({ id, note }): SpeechCount => {
        const { state = null, language = '' } = memorySpeech.get(noteKey({ chat, id })) ?? {};

        return { state, language, video: note?.type === NoteType.Video, count: 1 };
      }));
  const languages = isSaving() ? await data.speechLanguages(null) : {};
  const texts = Object.values(languages).reduce((sum, count) => sum + count, 0)
    + unsaved.flatMap(([, { messages }]) => messages).filter(message => spokenOf(message)?.text).length;
  const progress: SpeechProgress = { all: 0, done: 0, texts, missing: {} };

  [...saved, ...loaded].filter(({ video }) => videos || !video).forEach(({ state, language, count }) => {
    progress.all += count;

    if (state === SpeechState.Missing) {
      progress.missing[language] = (progress.missing[language] ?? 0) + count;
    } else if (state !== null) {
      progress.done += count;
    }
  });

  return progress;
};
