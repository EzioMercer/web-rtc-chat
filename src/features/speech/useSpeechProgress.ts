import { useEffect, useState } from 'react';
import { type SpeechProgress, speechProgress } from '../../store/thunks/speech/speechProgress.ts';
import { useAppDispatch } from '../../store/useAppDispatch.ts';
import { useAppSelector } from '../../store/useAppSelector.ts';

// How far the writing out of voice messages is (see speechProgress), as it goes on; null: not counted yet.
export const useSpeechProgress = (videos: boolean): SpeechProgress | null => {
  const dispatch = useAppDispatch();
  const changes = useAppSelector(state => state.speech.changes);
  const [progress, setProgress] = useState<SpeechProgress | null>(null);

  useEffect(() => {
    let gone = false;

    dispatch(speechProgress(videos)).then(
      counted => !gone && setProgress(counted),
      (err: unknown) => console.warn('The texts could not be counted', err),
    );

    return () => {
      gone = true;
    };
  }, [dispatch, videos, changes]);

  return progress;
};
