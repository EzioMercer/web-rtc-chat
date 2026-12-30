import type { UnknownAction } from '@reduxjs/toolkit';
import { contentAttached } from '../../../core/history/contentAttached.ts';
import { fileIndex } from '../../../core/history/fileIndex.ts';
import { isSaving } from '../../../core/history/isSaving.ts';
import { SpeechState } from '../../../core/speech/SpeechState.ts';
import { unpackSpeech } from '../../../core/speech/unpackSpeech.ts';
import { watchPower } from '../../../core/speech/watchPower.ts';
import { data } from '../../../core/storage/data.ts';
import { speechWritten } from '../../chat/chatSlice.ts';
import { keepSpeechFiles } from '../../../core/worker/keepSpeechFiles.ts';
import { persistence } from '../../persistence.ts';
import type { AppThunk, RootState } from '../../store.ts';
import { hasEngine } from './hasEngine.ts';
import { readModels } from './readModels.ts';
import { writeOut } from './writeOut.ts';
import { writer } from './writer.ts';

// A burst of messages (a restored backup, several forwarded) is looked at once.
const SETTLE_MS = 1_000;

// What of the state decides whether, and what, is written out by itself.
const decides = ({ app, backup, call, settings, speech }: RootState) => [
  app.phase,
  app.paused,
  app.mode,
  backup.cover,
  backup.job === null,
  call.status,
  settings.speech,
  speech.here,
  speech.paused,
];

let started = false;

// From the first time a text is asked for, and then from each start (see startSpeech): writes out voice messages by
// themselves as they come, and gives one that comes with content we know its text at once. Once per page.
export const watchSpeech = (): AppThunk => (dispatch) => {
  if (started) {
    return;
  }

  started = true;

  let timer = 0;

  const look = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void dispatch(writeOut()), SETTLE_MS);
  };

  contentAttached.listen(({ chat, id }) => {
    const content = fileIndex.of(chat, id);

    if (content) {
      data.speech(content.id).then((row) => {
        const speech = row?.state === SpeechState.Written ? unpackSpeech(row.data) : null;

        if (speech) {
          dispatch(speechWritten({ files: [{ chat, id }], speech }));
        }
      }).catch((err: unknown) => console.warn('A text could not be read', err));
    }

    look();
  });
  watchPower((power) => {
    writer.power = power;
    look();
  });
  document.addEventListener('visibilitychange', look);
  persistence.startListening({
    predicate: (_action: UnknownAction, now, before) => {
      const were = decides(before as RootState);

      return decides(now as RootState).some((value, i) => value !== were[i])
        // Those of a temporary identity are only here.
        || (!isSaving() && (now as RootState).chat !== (before as RootState).chat);
    },
    effect: (_action, api) => {
      const { app } = api.getState() as RootState;

      // Now another identity's, or a saved one's.
      if (app.mode !== (api.getOriginalState() as RootState).app.mode) {
        void dispatch(readModels()).catch(() => undefined);
      }

      look();
    },
  });
  void dispatch(readModels()).then((here) => {
    keepSpeechFiles(hasEngine(here));
    look();
  }, () => undefined);
};
