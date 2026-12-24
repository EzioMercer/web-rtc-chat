import { useState, type MouseEvent } from 'react';
import { NOTES_KEY } from '../../../core/chat/config.ts';
import { LIVE_STALE_MS } from '../../../core/location/config.ts';
import { geoUrl } from '../../../core/location/geoUrl.ts';
import { googleMapsUrl } from '../../../core/location/googleMapsUrl.ts';
import { useNow } from '../../../hooks/useNow.ts';
import { type LocationMessage, MessageAuthor } from '../../../core/chat/types.ts';
import { stopLiveLocation } from '../../../store/thunks/location/stopLiveLocation.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { isAndroid } from '../../../utils/isAndroid.ts';
import { isAppleDevice } from '../../../utils/isAppleDevice.ts';
import { MessageMeta } from '../../../ui/MessageMeta/MessageMeta.tsx';
import { cx } from '../../../utils/cx.ts';
import { formatAgo } from '../formatAgo.ts';
import { formatLeft } from '../formatLeft.ts';
import { LocationMap } from '../LocationMap/LocationMap.tsx';
import { OpenWithDialog } from '../OpenWithDialog/OpenWithDialog.tsx';
import { MapChoice } from '../../../core/settings/types.ts';
import styles from './LocationBubble.module.css';
import { useT } from '../../../hooks/useT.ts';
import { shownName } from '../../../core/contacts/shownName.ts';
import { ourName } from '../../../store/profile/ourName.ts';
import { Hidden } from '../../../ui/Hidden/Hidden.tsx';
import { laterWindows } from '../../later/laterWindows.ts';
import { LaterWindow } from '../../../ui/LaterWindow/LaterWindow.tsx';

type Props = {
  chat: string;
  location: LocationMessage;
};

// A shared place: a drawn map with a pin. It is a Google Maps link, so a long tap or right click offers the browser's
// "Copy link". With the real map on, a tap opens it on the real map (MapWindow); otherwise it opens the device's own
// way: Android's list of apps, a short list on an iPhone, iPad or Mac (which have none of their own), Google Maps in
// the browser elsewhere. A live one has the person's picture as its
// pin, a LIVE badge, the time left (none when shared until stopped) and, under it, when it last moved; ours can be
// stopped.
export const LocationBubble = ({ chat, location }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const [choosing, setChoosing] = useState(false);
  const [viewing, setViewing] = useState(false);
  const realMap = useAppSelector(state => state.settings.map === MapChoice.Real);
  const mine = location.from === MessageAuthor.Me;
  const contact = useAppSelector(state => state.contacts.list.find(c => c.id === chat));
  const ourPicture = useAppSelector(state => state.profile.picture);
  const ourLetter = useAppSelector(state => ourName(state.profile));
  const live = location.liveUntil !== undefined;
  // A change (a stop, say) shows at once, without waiting for the next tick.
  const now = Math.max(useNow(5_000, live), location.updatedAt ?? 0);
  const until = location.liveUntil ?? now;
  const running = live && until > now;
  const updated = location.updatedAt ?? location.at;
  const stale = running && now - updated > LIVE_STALE_MS;
  const progress = running ? (until - now) / Math.max(1, until - location.at) : 0;
  const timed = running && !location.open;

  // Only a live one has a line under the map: when it last moved (or, once ended, when it stopped).
  const status = () => {
    if (!running) {
      return t('location.lastUpdated', { time: { time: updated } });
    }

    return (
      <span className={cx(stale && styles.stale)}>{t('location.updated', { ago: formatAgo(now - updated) })}</span>
    );
  };

  // Anywhere else the link just opens, in a new tab.
  const open = (e: MouseEvent) => {
    if (realMap) {
      e.preventDefault();
      setViewing(true);
    } else if (isAndroid()) {
      e.preventDefault();
      window.location.assign(geoUrl(location));
    } else if (isAppleDevice()) {
      e.preventDefault();
      setChoosing(true);
    }
  };

  // When it was sent and, for ours, where it is (in Notes it goes nowhere).
  const meta = (overlay: boolean) => (
    <MessageMeta
      at={location.at}
      mark={mine && chat !== NOTES_KEY
        ? { pending: location.pending, sent: location.sent, tried: location.tried, seen: location.seen }
        : undefined}
      overlay={overlay}
    />
  );

  return (
    <div
      className={cx(
        styles.card,
        live && styles.live,
        running && styles.running,
        // Without a line under it, the map reaches the bubble's tail corner.
        !live && (mine ? styles.tailRight : styles.tailLeft),
      )}
    >
      <a
        className={styles.open}
        href={googleMapsUrl(location)}
        target="_blank"
        rel="noreferrer noopener"
        onClick={open}
      >
        <Hidden>{`${t(live ? 'quote.liveLocation' : 'quote.location')}, ${t('location.open')}`}</Hidden>
        <span className={styles.frame}>
          <LocationMap
            // Their ids carry a prefix on our side (see peerMessageId): without it both sides draw the same streets.
            seed={location.id.replace(/^p\./, '')}
            faded={live && !running}
            live={live
              ? {
                  picture: mine ? ourPicture : contact?.picture,
                  name: mine ? ourLetter : contact ? shownName(contact) : '',
                  running,
                }
              : undefined}
          >
            {live && (
              <span className={cx(styles.badge, running && styles.on)}>
                {running && <span className={styles.dot} />}
                {t(running ? 'location.live' : 'location.ended')}
              </span>
            )}
            {timed && <span className={styles.left}>{t('location.left', { time: formatLeft(until - now) })}</span>}
            {!live && <span className={styles.onMap}>{meta(true)}</span>}
            {timed && (
              <span className={styles.progress}>
                <span className={styles.bar} style={{ width: `${Math.max(0, Math.min(1, progress)) * 100}%` }} />
              </span>
            )}
          </LocationMap>
        </span>
        {live && (
          <span className={styles.info}>
            <span className={styles.meta}>{status()}</span>
            {meta(false)}
          </span>
        )}
      </a>
      {mine && running && (
        <button className={styles.stop} type="button" onClick={() => dispatch(stopLiveLocation(chat, location.id))}>
          {t('location.stop')}
        </button>
      )}
      {choosing && <OpenWithDialog point={location} onClose={() => setChoosing(false)} />}
      {viewing && (
        <LaterWindow file={laterWindows} onClose={() => setViewing(false)}>
          {({ MapWindow }) => <MapWindow chat={chat} id={location.id} onClose={() => setViewing(false)} />}
        </LaterWindow>
      )}
    </div>
  );
};
