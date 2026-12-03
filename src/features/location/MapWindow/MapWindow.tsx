import { useMemo, useState } from 'react';
import { useNow } from '../../../hooks/useNow.ts';
import { useT } from '../../../hooks/useT.ts';
import { shownName } from '../../../store/contacts/shownName.ts';
import { type LocationMessage, MessageAuthor, MessageKind } from '../../../store/chat/types.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { MapView } from '../MapView/MapView.tsx';
import { openInMaps } from '../openInMaps.ts';
import { OpenWithDialog } from '../OpenWithDialog/OpenWithDialog.tsx';
import type { MapPlace } from '../RealMap/RealMap.tsx';
import styles from './MapWindow.module.css';
import { ourName } from '../../../store/profile/ourName.ts';

type Props = {
  chat: string;
  // The location tapped in the chat.
  id: string;
  onClose: () => void;
};

const running = (location: LocationMessage, now: number) => (location.liveUntil ?? 0) > now;

// A location on the real map, opened from its bubble. One place per person at most: the tapped one, and the other
// person's live location while it runs (so ours shows only while we share it live in this chat). A live one moves
// as it comes; "Open in Maps" does what a tap on the bubble does with the drawn map.
export const MapWindow = ({ chat, id, onClose }: Props) => {
  const t = useT();
  const [choosing, setChoosing] = useState(false);
  const now = useNow(5_000, true);
  const messages = useAppSelector(state => state.chat.conversations[chat]);
  const contact = useAppSelector(state => state.contacts.list.find(c => c.id === chat));
  const ourPicture = useAppSelector(state => state.profile.picture);
  const ourLetter = useAppSelector(state => ourName(state.profile));
  const locations = useMemo(
    () => (messages ?? []).filter((m): m is LocationMessage => m.kind === MessageKind.Location),
    [messages],
  );
  const tapped = locations.find(location => location.id === id);
  const other = tapped && locations.findLast(location => (
    location.from !== tapped.from && running(location, now)
  ));
  // Whether each runs, rather than the time: a new list each tick would make the map redo its places.
  const tappedRuns = tapped ? running(tapped, now) : false;

  const places = useMemo(() => {
    const place = (location: LocationMessage, runs: boolean): MapPlace => {
      const mine = location.from === MessageAuthor.Me;

      return {
        id: location.id,
        lat: location.lat,
        lng: location.lng,
        accuracy: location.accuracy,
        live: location.liveUntil === undefined
          ? undefined
          : {
              picture: mine ? ourPicture : contact?.picture,
              name: mine ? ourLetter : contact ? shownName(contact) : '',
              running: runs,
            },
      };
    };

    return [
      ...(tapped ? [place(tapped, tappedRuns)] : []),
      ...(other ? [place(other, true)] : []),
    ];
  }, [tapped, tappedRuns, other, ourPicture, ourLetter, contact]);

  if (!tapped) {
    return null;
  }

  return (
    <Dialog title={t('location.shareTitle')} onClose={onClose}>
      <div className={styles.frame}>
        <MapView places={places} follow seed={tapped.id.replace(/^p\./, '')} />
      </div>
      <Button variant={ButtonVariant.Secondary} wide onClick={() => openInMaps(tapped, () => setChoosing(true))}>
        {t('location.open')}
      </Button>
      {choosing && <OpenWithDialog point={tapped} onClose={() => setChoosing(false)} />}
    </Dialog>
  );
};
