import { darkLook } from '../../../core/theme/darkLook.ts';
import type { NoteRef } from '../../../store/speech/types.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { LaterWindow } from '../../../ui/LaterWindow/LaterWindow.tsx';
import { laterWindows } from '../../later/laterWindows.ts';
import { useSpeechWindow } from '../../speech/useSpeechWindow.ts';
import { SoundPlayer } from '../SoundPlayer/SoundPlayer.tsx';
import { VideoPlayer } from '../VideoPlayer/VideoPlayer.tsx';
import styles from './PlayerPage.module.css';
import { TabStyles } from './TabStyles.tsx';

type Props = {
  name: string;
  url: string;
  sound: boolean;
  // The message it is in.
  note: NoteRef;
};

// A video's or sound's own tab: dark whatever the theme, as films look best.
export const PlayerPage = ({ name, url, sound, note }: Props) => {
  const look = useAppSelector(state => darkLook(state.theme.look));
  const speech = useSpeechWindow(note);

  return (
    <main className={styles.page} data-theme={look} aria-label={name}>
      {sound
        ? (
            <div className={styles.sound}>
              <h1 className={styles.name} dir="auto">{name}</h1>
              <SoundPlayer url={url} name={name} note={note} tab />
            </div>
          )
        : <VideoPlayer url={url} name={name} note={note} tab />}
      {(speech.asked || speech.choosing) && (
        <LaterWindow file={laterWindows} onClose={speech.onClose}>
          {({ SpeechWindow }) => (
            <>
              <SpeechWindow {...speech} />
              <TabStyles />
            </>
          )}
        </LaterWindow>
      )}
    </main>
  );
};
