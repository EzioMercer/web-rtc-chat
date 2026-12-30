import { useAppSelector } from '../../store/useAppSelector.ts';
import { noteKey } from '../../store/thunks/speech/noteKey.ts';

// What is being done for the text of a voice or round video message now, and why it has none though it was asked for.
export const useNoteSpeech = (chat: string, id: string) => {
  const key = noteKey({ chat, id });
  const work = useAppSelector(state => state.speech.work[key]);
  const trouble = useAppSelector(state => state.speech.trouble[key]);

  return { work, trouble };
};
