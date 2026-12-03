import { useEffect, useMemo, useState } from 'react';
import { LIVE_DURATIONS_MS } from '../../../core/location/config.ts';
import { positionError } from '../../../core/location/positionError.ts';
import { watchPlace } from '../../../core/location/watchPlace.ts';
import type { GeoPoint } from '../../../store/chat/types.ts';
import { mapChosen } from '../../../store/settings/settingsSlice.ts';
import { MapChoice } from '../../../store/settings/types.ts';
import { sendLocation } from '../../../store/thunks/location/sendLocation.ts';
import { startLiveLocation } from '../../../store/thunks/location/startLiveLocation.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { Rich } from '../../../ui/Rich/Rich.tsx';
import { SegmentedControl } from '../../../ui/SegmentedControl/SegmentedControl.tsx';
import { formatLeft } from '../formatLeft.ts';
import { LocationMap } from '../LocationMap/LocationMap.tsx';
import { MapView } from '../MapView/MapView.tsx';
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

// Finds where we are and sends it: once, or live for the chosen time. The place is watched while the window is open,
// so it gets more accurate as it waits, and the newest one is sent. With the real map, a one-time location can also
// be any place, chosen by moving the map under a pin. With the drawn map not chosen yet, a line says a real one
// exists.
export const LocationDialog = ({ convKey, live, onClose }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const contact = useAppSelector(state => state.contacts.list.find(c => c.id === convKey));
  const name = contact ? contactName(contact, t) : null;
  const picture = useAppSelector(state => state.profile.picture);
  const mapChoice = useAppSelector(state => state.settings.map);
  const real = mapChoice === MapChoice.Real;
  const [point, setPoint] = useState<GeoPoint | null>(null);
  const [error, setError] = useState<PlainKey | null>(null);
  const [duration, setDuration] = useState(LIVE_DURATIONS_MS[1]);
  // Counts the tries: "Try again" looks once more.
  const [attempt, setAttempt] = useState(0);
  // Choosing a place on the real map, and the place under the pin.
  const [choosing, setChoosing] = useState(false);
  const [chosen, setChosen] = useState<GeoPoint | null>(null);
  const durations = LIVE_DURATIONS_MS.map(value => ({ value, label: t(durationText(value)) }));
  const chosenTime = t(durationText(duration));
  const picking = choosing && real && !live;

  useEffect(() => watchPlace(
    (found) => {
      setPoint(found);
      setError(null);
    },
    err => setError(positionError(err)),
  ), [attempt]);

  const retry = () => {
    setError(null);
    setPoint(null);
    setAttempt(attempt + 1);
  };

  const send = () => {
    const place = picking ? chosen : point;

    if (!place) {
      return;
    }

    const sent = live
      ? dispatch(startLiveLocation(convKey, place, duration))
      : dispatch(sendLocation(convKey, place)) !== null;

    if (sent) {
      onClose();
    }
  };

  // Where we are, on the real map: a blue dot, or our picture for a live location.
  const here = useMemo(() => (point
    ? [{ id: 'here', ...point, here: !live, live: live ? { picture, running: true } : undefined }]
    : []), [point, live, picture]);

  const map = () => {
    if (real) {
      return (
        <div className={styles.frame}>
          <MapView
            places={here}
            follow={!picking}
            onChoose={picking ? setChosen : undefined}
            seed={`preview-${convKey}`}
          />
          {!point && !picking && (
            <span className={styles.finding}>{t(error ? 'location.notFound' : 'location.finding')}</span>
          )}
        </div>
      );
    }

    return (
      <LocationMap seed={`preview-${convKey}`} live={live ? { picture, running: Boolean(point) } : undefined}>
        {!point && (
          <span className={styles.overlay}>{t(error ? 'location.notFound' : 'location.finding')}</span>
        )}
      </LocationMap>
    );
  };

  const note = () => {
    if (real) {
      return name ? t('location.onlyNamedReal', { name }) : t('location.onlyReal');
    }

    return name ? t('location.onlyNamed', { name }) : t('location.only');
  };

  return (
    <Dialog title={t(live ? 'location.shareLive' : 'location.send')} onClose={onClose}>
      {map()}
      {mapChoice === null && (
        <p className={styles.hint}>
          <span>
            <Rich
              text={t('location.drawnHint')}
              parts={{
                use: (
                  <button className={styles.link} type="button" onClick={() => dispatch(mapChosen(MapChoice.Real))}>
                    {t('location.useReal')}
                  </button>
                ),
              }}
            />
          </span>
          <button
            className={styles.hide}
            type="button"
            aria-label={t('location.hideHint')}
            title={t('location.hideHint')}
            onClick={() => dispatch(mapChosen(MapChoice.Drawn))}
          >
            <Icon name="close" size={16} />
          </button>
        </p>
      )}
      {picking && <p className={styles.place}>{t('location.chooseNote')}</p>}
      {!picking && point?.accuracy !== undefined && (
        <p className={styles.place}>{t('location.accuracy', { meters: Math.round(point.accuracy) })}</p>
      )}
      {error && !picking && <p className={styles.error}>{t(error)}</p>}
      {live && (
        <>
          <SegmentedControl options={durations} value={duration} wide onChange={setDuration} />
          <p className={styles.note}>
            {name
              ? t('location.liveNoteNamed', { name, time: chosenTime })
              : t('location.liveNote', { time: chosenTime })}
          </p>
        </>
      )}
      <p className={styles.note}>{note()}</p>
      <div className={styles.buttons}>
        {real && !live && (
          <Button variant={ButtonVariant.Secondary} wide onClick={() => setChoosing(!choosing)}>
            {t(choosing ? 'location.useMine' : 'location.choose')}
          </Button>
        )}
        {error && !picking
          ? <Button variant={ButtonVariant.Secondary} wide onClick={retry}>{t('location.tryAgain')}</Button>
          : (
              <Button wide disabled={picking ? !chosen : !point} onClick={send}>
                {t(live ? 'location.shareLive' : picking ? 'location.sendPlace' : 'location.sendThis')}
              </Button>
            )}
      </div>
    </Dialog>
  );
};
