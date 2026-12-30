import type { NoteRef } from '../../../store/speech/types.ts';
import { DownloadQuestion } from '../DownloadQuestion/DownloadQuestion.tsx';
import { LanguagePicker } from '../LanguagePicker/LanguagePicker.tsx';

type Props = {
  // The message whose text needs the first download, or whose language is being chosen.
  asked: NoteRef | null;
  choosing: NoteRef | null;
  onClose: () => void;
};

// The window a voice message's text opened: over the whole app, so it stays when the message scrolls away.
export const SpeechWindow = ({ asked, choosing, onClose }: Props) => {
  if (asked) {
    return <DownloadQuestion note={asked} onClose={onClose} />;
  }

  return choosing && <LanguagePicker note={choosing} onClose={onClose} />;
};
