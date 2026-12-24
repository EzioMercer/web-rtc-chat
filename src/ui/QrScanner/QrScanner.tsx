import { useEffect, useRef, useState } from 'react';
import styles from './QrScanner.module.css';
import { useT } from '../../hooks/useT.ts';
import { loadQrReader, type QrReader } from './loadQrReader.ts';
import { scanArea } from './scanArea.ts';
import { ErrorText } from '../ErrorText/ErrorText.tsx';

type Props = {
  onResult: (text: string) => void;
};

// The time between two looks for a code, counted from the end of the last one: a slow device never falls behind.
const SCAN_MS = 250;

// Reads a QR code with the camera (see loadQrReader): what is shown is what is looked through (see scanArea).
// Everything happens on this device.
export const QrScanner = ({ onResult }: Props) => {
  const t = useT();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer = 0;
    let stopped = false;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { willReadFrequently: true });

    const look = async (read: QrReader): Promise<string | null> => {
      const video = videoRef.current;

      if (!video || !context || video.readyState < 2) {
        return null;
      }

      const { x, y, side, size } = scanArea(video.videoWidth, video.videoHeight);

      canvas.width = size;
      canvas.height = size;
      context.drawImage(video, x, y, side, side, 0, 0, size, size);

      return read(canvas, context);
    };

    const scan = (read: QrReader) => {
      timer = window.setTimeout(() => {
        // A picture that couldn't be looked through is one without a code: the next one is tried.
        void look(read).catch(() => null).then((text) => {
          if (stopped) {
            return;
          }

          if (text) {
            onResult(text);
          } else {
            scan(read);
          }
        });
      }, SCAN_MS);
    };

    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      .then((media) => {
        if (stopped) {
          media.getTracks().forEach(track => track.stop());

          return;
        }

        stream = media;

        if (videoRef.current) {
          videoRef.current.srcObject = media;
        }

        void loadQrReader().then((read) => {
          if (!stopped) {
            scan(read);
          }
        });
      })
      .catch(() => setError(true));

    return () => {
      stopped = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach(track => track.stop());
    };
  }, [onResult]);

  return error
    ? <ErrorText>{t('qr.cameraError')}</ErrorText>
    : <video ref={videoRef} className={styles.video} autoPlay playsInline muted />;
};
