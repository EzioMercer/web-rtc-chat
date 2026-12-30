import { darkLook } from '../../../core/theme/darkLook.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { SoundPlayer } from '../SoundPlayer/SoundPlayer.tsx';
import { VideoPlayer } from '../VideoPlayer/VideoPlayer.tsx';
import styles from './PlayerPage.module.css';

type Props = {
  name: string;
  url: string;
  sound: boolean;
};

// A video's or sound's own tab: dark whatever the theme, as films look best.
export const PlayerPage = ({ name, url, sound }: Props) => {
  const look = useAppSelector(state => darkLook(state.theme.look));

  return (
    <main className={styles.page} data-theme={look} aria-label={name}>
      {sound
        ? (
            <div className={styles.sound}>
              <h1 className={styles.name} dir="auto">{name}</h1>
              <SoundPlayer url={url} name={name} tab />
            </div>
          )
        : <VideoPlayer url={url} name={name} tab />}
    </main>
  );
};
