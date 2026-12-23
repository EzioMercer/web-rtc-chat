import QRCode from 'qrcode';
import { useEffect, useRef } from 'react';
import styles from './QrCode.module.css';
import { useT } from '../../hooks/useT.ts';

type Props = {
  text: string;
};

export const QrCode = ({ text }: Props) => {
  const t = useT();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (canvasRef.current) {
      void QRCode.toCanvas(canvasRef.current, text, { width: 240, margin: 2, errorCorrectionLevel: 'M' });
    }
  }, [text]);

  return <canvas ref={canvasRef} className={styles.qr} role="img" aria-label={t('qr.label')} />;
};
