import { useEffect, useState } from 'react';
import { NOTES_KEY } from '../../../core/chat/config.ts';
import { LIVE_DURATIONS_MS } from '../../../core/location/config.ts';
import { positionError } from '../../../core/location/positionError.ts';
import { watchPlace } from '../../../core/location/watchPlace.ts';
import type { GeoPoint } from '../../../core/chat/types.ts';
import { mapChosen } from '../../../store/settings/settingsSlice.ts';
import { MapChoice } from '../../../core/settings/types.ts';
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
import { PlaceSearch } from '../PlaceSearch/PlaceSearch.tsx';
import type { FoundPlace } from '../../../core/places/FoundPlace.ts';
import styles from './LocationDialog.module.css';
import { useT } from '../../../hooks/useT.ts';
import type { PlainKey, TextRef } from '../../../core/i18n/types.ts';
import { contactName } from '../../../store/contacts/contactName.ts';
import { ourName } from '../../../store/profile/ourName.ts';
import { ErrorText } from '../../../ui/ErrorText/ErrorText.tsx';

type Props = {
  convKey: string;
  onClose: () => void;
};

// The choice that runs a live location until it is stopped (the others are how long, in ms).
const UNTIL_STOPPED = 0;

// How long, in the note's sentence: "15 min", then whole hours in words ("1 hour", "8 hours"). The choices
// themselves are short ("1 h", formatLeft), to fit side by side.
const durationText = (value: number): TextRef => (
  value < 3_600_000 ? formatLeft(value) : { key: 'left.wholeHours', values: { count: value / 3_600_000 } }
);

// Finds where we are and sends it once, or, after "Share live location", live for the chosen time or until stopped.
// The place is watched while the window is open, so it gets more accurate as it waits, and the newest one is sent.
// On the real map, moving it by hand chooses another place to send once (its button brings us back). With the drawn
// map not chosen yet, a line says a real one exists. With the real map, a place can also be found by its address. In
// Notes there is no one to share it live with.
export const LocationDialog = ({ convKey, onClose }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const contact = useAppSelector(state => state.contacts.list.find(c => c.id === convKey));
  const name = contact ? contactName(contact, t) : null;
  const picture = useAppSelector(state => state.profile.picture);
  const ourLetter = useAppSelector(state => ourName(state.profile));
  const mapChoice = useAppSelector(state => state.settings.map);
  const real = mapChoice === MapChoice.Real;
  const [live, setLive] = useState(false);
  const [point, setPoint] = useState<GeoPoint | null>(null);
  const [error, setError] = useState<PlainKey | null>(null);
  const [duration, setDuration] = useState(LIVE_DURATIONS_MS[1]);
  // Counts the tries: "Try again" looks once more.
  const [attempt, setAttempt] = useState(0);
  // The place under the real map's pin, once the map was moved by hand.
  const [chosen, setChosen] = useState<GeoPoint | null>(null);
  // A place found by its address, for the real map to go to; and whether the real map shows (else no search).
  const [goTo, setGoTo] = useState<{ point: GeoPoint; bounds?: FoundPlace['bounds'] } | null>(null);
  const [realShown, setRealShown] = useState(false);
  // The times never break ("15 min" on one line), so only "Until I stop" wraps when they don't fit.
  const durations = [
    ...LIVE_DURATIONS_MS.map(value => ({ value, label: t(formatLeft(value)).replace(/ /g, '\u00a0') })),
    { value: UNTIL_STOPPED, label: t('location.untilStopped') },
  ];
  const picked = live ? null : chosen;

  useEffect(() => watchPlace(
    (found) => {
      setPoint(found);
      setError(null);
    },
    err => setError(positionError(err)),
  ), [attempt]);

  const pickFound = (place: FoundPlace) => {
    const found = { lat: place.lat, lng: place.lng };

    setChosen(found);
    setGoTo({ point: found, bounds: place.bounds });
  };

  const retry = () => {
    setError(null);
    setPoint(null);
    setAttempt(attempt + 1);
  };

  const send = () => {
    const place = picked ?? point;

    if (!place) {
      return;
    }

    const sent = live
      ? dispatch(startLiveLocation(convKey, place, duration === UNTIL_STOPPED ? null : duration))
      : dispatch(sendLocation(convKey, place)) !== null;

    if (sent) {
      onClose();
    }
  };

  // Where we are, on the real map: a blue dot, or our picture for a live location.
  const here = point
    ? [{ id: 'here', ...point, here: true, live: live ? { picture, name: ourLetter, running: true } : undefined }]
    : [];

  const liveNote = () => {
    if (duration === UNTIL_STOPPED) {
      return name ? t('location.liveNoteOpenNamed', { name }) : t('location.liveNoteOpen');
    }

    const time = t(durationText(duration));

    return name ? t('location.liveNoteNamed', { name, time }) : t('location.liveNote', { time });
  };

  const map = () => {
    if (real) {
      return (
        <div className={styles.frame}>
          <MapView
            places={here}
            follow
            onChoose={live ? undefined : setChosen}
            goTo={live ? null : goTo}
            onReal={() => setRealShown(true)}
            seed={`preview-${convKey}`}
          />
          {!point && !picked && (
            <span className={styles.finding}>{t(error ? 'location.notFound' : 'location.finding')}</span>
          )}
        </div>
      );
    }

    return (
      <LocationMap
        seed={`preview-${convKey}`}
        live={live ? { picture, name: ourLetter, running: Boolean(point) } : undefined}
      >
        {!point && (
          <span className={styles.overlay}>{t(error ? 'location.notFound' : 'location.finding')}</span>
        )}
      </LocationMap>
    );
  };

  const sendButton = () => {
    if (error && !picked) {
      return <Button variant={ButtonVariant.Secondary} wide onClick={retry}>{t('location.tryAgain')}</Button>;
    }

    const label = live ? 'location.shareLive' : picked ? 'location.sendPlace' : 'location.sendMine';

    return <Button wide disabled={!(picked ?? point)} onClick={send}>{t(label)}</Button>;
  };

  return (
    <Dialog
      title={t(live ? 'location.shareLive' : 'location.send')}
      onClose={onClose}
      onBack={live ? () => setLive(false) : undefined}
    >
      {real && realShown && !live && <PlaceSearch near={chosen ?? point} from={point ?? chosen} onPick={pickFound} />}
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
      {!picked && point?.accuracy !== undefined && (
        <p className={styles.place}>{t('location.accuracy', { meters: Math.round(point.accuracy) })}</p>
      )}
      {error && !picked && <ErrorText>{t(error)}</ErrorText>}
      {live && (
        <>
          <SegmentedControl
            label={t('location.shareLive')}
            options={durations}
            value={duration}
            wide
            byText
            onChange={setDuration}
          />
          <p className={styles.note}>{liveNote()}</p>
        </>
      )}
      <div className={styles.buttons}>
        {!live && convKey !== NOTES_KEY && (
          <Button
            variant={ButtonVariant.Secondary}
            wide
            onClick={() => {
              setLive(true);
              setChosen(null);
              setGoTo(null);
            }}
          >
            <Icon name="live" size={18} />
            {t('location.shareLive')}
          </Button>
        )}
        {sendButton()}
      </div>
    </Dialog>
  );
};
