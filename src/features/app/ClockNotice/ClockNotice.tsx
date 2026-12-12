import { useState } from 'react';
import { CLOCK_OFF_WARN_MS } from '../../../core/time/config.ts';
import { useT } from '../../../hooks/useT.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { Notice } from '../../../ui/Notice/Notice.tsx';
import { clockOffText } from './clockOffText.ts';

// Says that the device clock is far from the world's time (see app.clockOff). The app keeps the right time anyway;
// the user may want to fix the device for other apps. Closed, it stays closed until the page is loaded again or the
// difference changes.
export const ClockNotice = () => {
  const t = useT();
  const off = useAppSelector(state => state.app.clockOff);
  const [closed, setClosed] = useState<number | null>(null);

  if (off === null || Math.abs(off) < CLOCK_OFF_WARN_MS
    || (closed !== null && Math.abs(off - closed) < CLOCK_OFF_WARN_MS)) {
    return null;
  }

  return (
    <Notice actions={<Button variant={ButtonVariant.Ghost} onClick={() => setClosed(off)}>{t('clock.close')}</Button>}>
      <b>{t(clockOffText(off))}</b>
      {` ${t('clock.fine')}`}
    </Notice>
  );
};
