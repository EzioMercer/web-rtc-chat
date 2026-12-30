import { useEffect } from 'react';
import { hideCaptions } from '../../store/thunks/speech/hideCaptions.ts';
import { noteKey } from '../../store/thunks/speech/noteKey.ts';
import { playing } from '../../store/thunks/speech/playing.ts';
import { showCaptions } from '../../store/thunks/speech/showCaptions.ts';
import type { NoteRef } from '../../store/speech/types.ts';
import { useAppDispatch } from '../../store/useAppDispatch.ts';
import { useAppSelector } from '../../store/useAppSelector.ts';
import { useNoteSpeech } from '../speech/useNoteSpeech.ts';

// The captions of a video or sound: what is said in it, written out on this device once they are turned on. The same in
// its message and in its tab.
export const useCaptions = (note: NoteRef, media: HTMLMediaElement | null) => {
  const dispatch = useAppDispatch();
  const { chat, id } = note;
  const captions = useAppSelector(state => state.speech.captions[noteKey({ chat, id })]);
  const { work, trouble } = useNoteSpeech(chat, id);
  // Not while the first download is only being asked for.
  const on = captions !== undefined && (captions.speech !== null || work !== undefined || trouble !== undefined);

  // They are written out from the moment it is at.
  useEffect(() => {
    if (!on || !media) {
      return undefined;
    }

    const key = noteKey({ chat, id });

    const at = () => media.currentTime;

    playing.set(key, at);

    return () => {
      if (playing.get(key) === at) {
        playing.delete(key);
      }
    };
  }, [on, media, chat, id]);

  return {
    on,
    speech: captions?.speech ?? null,
    written: captions?.written,
    work,
    trouble,
    toggle: () => void dispatch(on ? hideCaptions(note) : showCaptions(note)),
  };
};
