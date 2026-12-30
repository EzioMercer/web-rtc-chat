import { downloadAsked, languageAsked } from '../../store/speech/speechSlice.ts';
import type { NoteRef } from '../../store/speech/types.ts';
import { useAppDispatch } from '../../store/useAppDispatch.ts';
import { useAppSelector } from '../../store/useAppSelector.ts';

const isOf = (note: NoteRef | null, tab?: NoteRef) => note !== null
  && (tab ? note.tab === true && note.id === tab.id && note.chat === tab.chat : !note.tab);

// The message whose text needs the first download, or whose language is being chosen: a window of the app's page, or of
// the tab that message is played in (`tab`).
export const useSpeechWindow = (tab?: NoteRef) => {
  const dispatch = useAppDispatch();
  const asked = useAppSelector(state => state.speech.asked);
  const choosing = useAppSelector(state => state.speech.choosing);

  return {
    asked: isOf(asked, tab) ? asked : null,
    choosing: isOf(choosing, tab) ? choosing : null,
    onClose: () => {
      dispatch(downloadAsked(null));
      dispatch(languageAsked(null));
    },
  };
};
