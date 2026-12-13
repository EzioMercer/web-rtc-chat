import { type FormEvent, useRef, useState } from 'react';
import type { GeoPoint } from '../../../core/chat/types.ts';
import { AppError } from '../../../core/i18n/AppError.ts';
import type { TextRef } from '../../../core/i18n/types.ts';
import { distanceMeters } from '../../../core/location/distanceMeters.ts';
import { MAX_QUERY_CHARS } from '../../../core/places/config.ts';
import type { FoundPlace } from '../../../core/places/FoundPlace.ts';
import { searchPlaces } from '../../../core/places/searchPlaces.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import { Spinner } from '../../../ui/Spinner/Spinner.tsx';
import { EnterKey } from '../../../ui/TextField/EnterKey.ts';
import { TextField } from '../../../ui/TextField/TextField.tsx';
import styles from './PlaceSearch.module.css';

type Props = {
  // Where places come first (the map's centre); null while it isn't known.
  near: GeoPoint | null;
  // Where each place's distance is measured from (where we are); null: none shown.
  from: GeoPoint | null;
  onPick: (place: FoundPlace) => void;
};

// A field to find a place by its address or name. Nominatim is asked only when Search or Enter is pressed (its rules
// forbid searching as the words are typed); its places show nearest first, each with how far it is (worked out here,
// nothing more sent; in Nominatim's order while we don't know where we are). A pick closes the list; the words stay.
export const PlaceSearch = ({ near, from, onPick }: Props) => {
  const t = useT();
  const format = useFormat();
  const language = useAppSelector(state => state.app.language);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [places, setPlaces] = useState<FoundPlace[] | null>(null);
  const [problem, setProblem] = useState<TextRef | null>(null);
  // Counts the searches, so only the last one's answer shows.
  const latest = useRef(0);

  const search = (event?: FormEvent) => {
    event?.preventDefault();

    if (!query.trim()) {
      return;
    }

    const id = latest.current + 1;

    latest.current = id;
    setBusy(true);
    setProblem(null);
    searchPlaces(query, language, near).then(
      found => latest.current === id && setPlaces(found),
      (err: unknown) => {
        if (latest.current === id) {
          setPlaces(null);
          setProblem(err instanceof AppError ? err.text : { key: 'location.search.down' });
        }
      },
    ).finally(() => latest.current === id && setBusy(false));
  };

  // Nearest first, each with its distance.
  const shown = (places ?? [])
    .map(place => ({ place, far: from ? distanceMeters(from, place) : null }))
    .sort((a, b) => (a.far ?? 0) - (b.far ?? 0));

  const pick = (place: FoundPlace) => {
    setPlaces(null);
    onPick(place);
  };

  const hint = () => {
    if (problem) {
      return <span className={styles.problem}>{t(problem)}</span>;
    }

    return places?.length === 0 ? t('location.search.none') : undefined;
  };

  return (
    <form className={styles.search} role="search" onSubmit={search}>
      <TextField
        label={t('location.search.label')}
        value={query}
        onChange={setQuery}
        placeholder={t('location.search.placeholder')}
        maxLength={MAX_QUERY_CHARS}
        enterKey={EnterKey.Search}
        hint={hint()}
        action={busy
          ? <span className={styles.busy}><Spinner label={t('location.search.searching')} /></span>
          : <IconButton icon="search" label={t('location.search.go')} onClick={() => search()} />}
      />
      {shown.length > 0 && (
        <ul className={styles.list} aria-label={t('location.search.found')}>
          {shown.map(({ place, far }) => (
            <li key={`${place.lat},${place.lng},${place.name}`}>
              <button
                className={styles.row}
                type="button"
                title={place.detail ? `${place.name}, ${place.detail}` : place.name}
                onClick={() => pick(place)}
              >
                <span className={styles.names}>
                  <span className={styles.name} dir="auto">{place.name}</span>
                  {place.detail && <span className={styles.detail} dir="auto">{place.detail}</span>}
                </span>
                {far !== null && <span className={styles.far}>{format.distance(far)}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
};
