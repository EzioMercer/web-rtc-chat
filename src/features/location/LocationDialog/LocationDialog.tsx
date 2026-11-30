import { useEffect, useState } from 'react';
import { LIVE_DURATIONS_MS } from '../../../core/location/config.ts';
import { findPosition } from '../../../core/location/findPosition.ts';
import { positionError } from '../../../core/location/positionError.ts';
import type { GeoPoint } from '../../../store/chat/types.ts';
import { sendLocation } from '../../../store/thunks/location/sendLocation.ts';
import { startLiveLocation } from '../../../store/thunks/location/startLiveLocation.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { SegmentedControl } from '../../../ui/SegmentedControl/SegmentedControl.tsx';
import { formatLeft } from '../formatLeft.ts';
import { LocationMap } from '../LocationMap/LocationMap.tsx';
import styles from './LocationDialog.module.css';
import { useT } from '../../../hooks/useT.ts';
import type { PlainKey, TextRef } from '../../../core/i18n/types.ts';
import { contactName } from '../../../store/contacts/contactName.ts';

type Props = {
  convKey: string;
  live: boolean;
  onClose: () => void;
};

// A choice of how long: "15 min", then whole hours in words ("1 hour", "8 hours").
const durationText = (value: number): TextRef => (
  value < 3_600_000 ? formatLeft(value) : { key: 'left.wholeHours', values: { count: value / 3_600_000 } }
);

// Finds where we are and sends it: once, or live for the chosen time.
export const LocationDialog = ({ convKey, live, onClose }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const contact = useAppSelector(state => state.contacts.list.find(c => c.id === convKey));
  const name = contact ? contactName(contact, t) : null;
  const picture = useAppSelector(state => state.profile.picture);
  const [point, setPoint] = useState<GeoPoint | null>(null);
  const [error, setError] = useState<PlainKey | null>(null);
  const [duration, setDuration] = useState(LIVE_DURATIONS_MS[1]);
  // Counts the tries: "Try again" looks once more.
  const [attempt, setAttempt] = useState(0);
  const durations = LIVE_DURATIONS_MS.map(value => ({ value, label: t(durationText(value)) }));
  const chosen = t(durationText(duration));

  useEffect(() => {
    let alive = true;

    findPosition().then(
      found => alive && setPoint(found),
      (err: unknown) => alive && setError(positionError(err)),
    );

    return () => {
      alive = false;
    };
  }, [attempt]);

  const retry = () => {
    setError(null);
    setPoint(null);
    setAttempt(attempt + 1);
  };

  const send = () => {
    if (!point) {
      return;
    }

    const sent = live
      ? dispatch(startLiveLocation(convKey, point, duration))
      : dispatch(sendLocation(convKey, point)) !== null;

    if (sent) {
      onClose();
    }
  };

  return (
    <Dialog title={t(live ? 'location.shareLive' : 'location.send')} onClose={onClose}>
      <LocationMap seed={`preview-${convKey}`} live={live ? { picture, running: Boolean(point) } : undefined}>
        {!point && (
          <span className={styles.overlay}>{t(error ? 'location.notFound' : 'location.finding')}</span>
        )}
      </LocationMap>
      {point?.accuracy !== undefined && (
        <p className={styles.place}>{t('location.accuracy', { meters: Math.round(point.accuracy) })}</p>
      )}
      {error && <p className={styles.error}>{t(error)}</p>}
      {live && (
        <>
          <SegmentedControl options={durations} value={duration} wide onChange={setDuration} />
          <p className={styles.note}>
            {name
              ? t('location.liveNoteNamed', { name, time: chosen })
              : t('location.liveNote', { time: chosen })}
          </p>
        </>
      )}
      <p className={styles.note}>{name ? t('location.onlyNamed', { name }) : t('location.only')}</p>
      <div className={styles.buttons}>
        {error
          ? <Button variant={ButtonVariant.Secondary} wide onClick={retry}>{t('location.tryAgain')}</Button>
          : (
              <Button wide disabled={!point} onClick={send}>
                {t(live ? 'location.shareLive' : 'location.sendThis')}
              </Button>
            )}
      </div>
    </Dialog>
  );
};
