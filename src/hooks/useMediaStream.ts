import { useEffect, useRef, type RefObject } from 'react';

// Plays `stream` in the video or audio element of `ref`. Not every browser takes in a track added to the stream it
// already plays (Safari), so the same stream is attached again when `version` changes.
export const useMediaStream = (
  ref: RefObject<HTMLMediaElement | null>,
  stream: MediaStream | null,
  version?: number,
) => {
  const attached = useRef<number | undefined>(undefined);

  useEffect(() => {
    const element = ref.current;

    if (!element || (element.srcObject === stream && attached.current === version)) {
      return;
    }

    if (element.srcObject === stream) {
      element.srcObject = null;
    }

    element.srcObject = stream;
    attached.current = version;
  }, [ref, stream, version]);
};
