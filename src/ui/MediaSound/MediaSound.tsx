import { useRef } from 'react';
import { useMediaStream } from '../../hooks/useMediaStream.ts';

type Props = {
  stream: MediaStream | null;
  // Changes when tracks were added to the same stream, so the element is re-attached.
  version?: number;
};

// Plays the sound of a MediaStream. Nothing to see: an <audio> without controls takes no place.
export const MediaSound = ({ stream, version }: Props) => {
  const audioRef = useRef<HTMLAudioElement>(null);

  useMediaStream(audioRef, stream, version);

  return <audio ref={audioRef} autoPlay />;
};
