import { useEffect, useState } from 'react';
import { keepAt } from '../keepAt.ts';
import styles from './FramePreview.module.css';

type Props = {
  url: string;
  // The moment to show (seconds).
  at: number;
  width: number;
  height: number;
};

// The frame of a video at a moment, in small: a second player of the same video, never heard, that only goes there, so
// it reads just the pieces around it. It goes on to the newest moment once it has drawn the one before.
export const FramePreview = ({ url, at, width, height }: Props) => {
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (!video) {
      return undefined;
    }

    return keepAt(video, at);
  }, [video, at]);

  return (
    <video
      ref={setVideo}
      className={styles.frame}
      style={{ width, height }}
      src={url}
      preload="auto"
      muted
      playsInline
      tabIndex={-1}
      aria-hidden="true"
    />
  );
};
