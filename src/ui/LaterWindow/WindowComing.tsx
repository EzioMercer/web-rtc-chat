import { useEffect, useState } from 'react';
import { useT } from '../../hooks/useT.ts';
import { Dialog } from '../Dialog/Dialog.tsx';
import { Spinner } from '../Spinner/Spinner.tsx';

type Props = {
  onClose: () => void;
};

// How long a window may take (ms) before this stands in for it: a shorter wait would only make it flash.
const PATIENCE_MS = 300;

// In a window's place while its code is still on its way.
export const WindowComing = ({ onClose }: Props) => {
  const t = useT();
  const [long, setLong] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setLong(true), PATIENCE_MS);

    return () => window.clearTimeout(timer);
  }, []);

  return long && (
    <Dialog title={t('common.loading')} onClose={onClose}>
      <Spinner label={t('common.loading')} size={24} />
    </Dialog>
  );
};
