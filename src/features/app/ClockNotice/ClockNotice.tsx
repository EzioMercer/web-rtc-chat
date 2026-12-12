import { CLOCK_OFF_WARN_MS } from '../../../core/time/config.ts';
import { useT } from '../../../hooks/useT.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Notice } from '../../../ui/Notice/Notice.tsx';
import { clockOffText } from './clockOffText.ts';

// Says that the device clock is far from the world's time (see app.clockOff). The app keeps the right time anyway,
// but other apps on the device don't: it stays until the device clock is fixed, which the app sees within seconds
// (changing the device clock checks the time again, see watchClock).
export const ClockNotice = () => {
  const t = useT();
  const off = useAppSelector(state => state.app.clockOff);

  if (off === null || Math.abs(off) < CLOCK_OFF_WARN_MS) {
    return null;
  }

  return (
    <Notice>
      <b>{t(clockOffText(off))}</b>
      {` ${t('clock.fix')}`}
    </Notice>
  );
};
