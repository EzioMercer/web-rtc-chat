import { useEffect, useRef } from 'react';
import { useMediaStream } from '../../hooks/useMediaStream.ts';

type Props = {
  stream: MediaStream | null;
  className?: string;
  // Changes when tracks were added to the same stream, so the element is re-attached.
  version?: number;
  // The picture's shape (width / height), whenever it is known or changes (e.g. a phone is turned).
  onShape?: (ratio: number) => void;
};

// <video> that shows a MediaStream, without its sound (see MediaSound).
export const MediaVideo = ({ stream, className, version, onShape }: Props) => {
  const videoRef = useRef<HTMLVideoElement>(null);

  useMediaStream(videoRef, stream, version);

  useEffect(() => {
    const video = videoRef.current;

    if (!video || !onShape) {
      return;
    }

    const report = () => {
      if (video.videoWidth && video.videoHeight) {
        onShape(video.videoWidth / video.videoHeight);
      }
    };

    report();
    video.addEventListener('loadedmetadata', report);
    video.addEventListener('resize', report);

    return () => {
      video.removeEventListener('loadedmetadata', report);
      video.removeEventListener('resize', report);
    };
  }, [onShape]);

  return <video ref={videoRef} className={className} autoPlay playsInline muted />;
};
