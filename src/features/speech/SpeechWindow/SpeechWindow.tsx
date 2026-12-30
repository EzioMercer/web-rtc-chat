import type { useSpeechWindow } from '../useSpeechWindow.ts';
import { DownloadQuestion } from '../DownloadQuestion/DownloadQuestion.tsx';
import { LanguagePicker } from '../LanguagePicker/LanguagePicker.tsx';

type Props = ReturnType<typeof useSpeechWindow>;

// The window a message's text or captions opened: over the whole app, so it stays when the message scrolls away.
export const SpeechWindow = ({ asked, choosing, onClose }: Props) => {
  if (asked) {
    return <DownloadQuestion note={asked} onClose={onClose} />;
  }

  return choosing && <LanguagePicker note={choosing} onClose={onClose} />;
};
