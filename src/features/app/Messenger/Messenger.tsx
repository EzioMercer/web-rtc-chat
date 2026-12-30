import { useEffect } from 'react';
import { useBackLayers } from '../useBackLayers.ts';
import { historySaver } from '../../../core/history/historySaver.ts';
import { renewRelays } from '../../../core/nostr/renewRelays.ts';
import { useCallSounds } from '../../calls/useCallSounds.ts';
import { usePausedVideo } from '../../calls/usePausedVideo.ts';
import { seeConversation } from '../../../store/thunks/chat/seeConversation.ts';
import { connectWaiting } from '../../../store/thunks/chat/connectWaiting.ts';
import { openInvite } from '../../../store/thunks/invite/openInvite.ts';
import { revokeFiles } from '../../../store/thunks/chat/revokeFiles.ts';
import { downloadAsked, languageAsked } from '../../../store/speech/speechSlice.ts';
import { contactPageClosed } from '../../../store/ui/uiSlice.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { store } from '../../../store/store.ts';
import { NOTES_KEY } from '../../../core/chat/config.ts';
import { MANUAL_KEY, RETRY_BACK_MS } from '../../../core/webrtc/config.ts';
import { selectConversation } from '../../../store/thunks/chat/selectConversation.ts';
import { useT } from '../../../hooks/useT.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { PartBoundary } from '../../../ui/PartBoundary/PartBoundary.tsx';
import { CallBanner } from '../../calls/CallBanner/CallBanner.tsx';
import { CallSound } from '../../calls/CallSound/CallSound.tsx';
import { FloatingCall } from '../../calls/FloatingCall/FloatingCall.tsx';
import { SmallVideo } from '../../calls/SmallVideo/SmallVideo.tsx';
import { ChatPane } from '../../chat/ChatPane/ChatPane.tsx';
import { EmptyPane } from '../EmptyPane/EmptyPane.tsx';
import { News } from '../../notifications/News/News.tsx';
import { NotesPane } from '../../notes/NotesPane/NotesPane.tsx';
import { ReceivedInviteDialog } from '../../contacts/ReceivedInviteDialog/ReceivedInviteDialog.tsx';
import { RequestDialog } from '../../contacts/RequestDialog/RequestDialog.tsx';
import { Sidebar } from '../Sidebar/Sidebar.tsx';
import styles from './Messenger.module.css';
import { laterWindows } from '../../later/laterWindows.ts';
import { Later } from '../../../ui/Later/Later.tsx';
import { LaterWindow } from '../../../ui/LaterWindow/LaterWindow.tsx';

// Back from the background after longer than this: test the relay connections and reconnect.
const BACKGROUND_RENEW_MS = 10_000;

// Contacts on the left, the open conversation on the right. On phones, one of the two fills the screen.

export const Messenger = () => {
  const dispatch = useAppDispatch();
  const t = useT();
  const selected = useAppSelector(state => state.ui.selected);
  const hasContacts = useAppSelector(state => state.contacts.list.length > 0);
  const contactPage = useAppSelector(state => state.ui.contactPage);
  const asked = useAppSelector(state => state.speech.asked);
  const choosing = useAppSelector(state => state.speech.choosing);

  useBackLayers();
  useCallSounds();
  usePausedVideo();

  useEffect(() => {
    // An invite link pasted into the address bar while the app is open.
    const onHash = () => {
      if (window.location.hash.includes('invite=')) {
        dispatch(openInvite(window.location.hash));
        window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
      }
    };

    let hiddenAt = 0;

    // Coming back to the tab, what came to the open conversation meanwhile is seen. After a while in the background
    // (phones pause apps there, and relay connections may have died), the relay connections are tested and the dead
    // ones opened again, and whoever we want to reach is tried, unless they just were.
    const onVisible = () => {
      const key = store.getState().ui.selected;

      if (document.hidden) {
        hiddenAt = performance.now();

        return;
      }

      if (key) {
        dispatch(seeConversation(key));
      }

      if (hiddenAt && performance.now() - hiddenAt > BACKGROUND_RENEW_MS) {
        void renewRelays();
        dispatch(connectWaiting(RETRY_BACK_MS));
      }

      hiddenAt = 0;
    };

    // Save what is still waiting, and free received files from memory, when the page goes away.
    const onHide = () => {
      void historySaver.flush();
      Object.values(store.getState().chat).forEach(chat => revokeFiles(chat.messages));
    };

    window.addEventListener('hashchange', onHash);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pagehide', onHide);

    return () => {
      window.removeEventListener('hashchange', onHash);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pagehide', onHide);
    };
  }, [dispatch]);

  const closePage = () => dispatch(contactPageClosed());

  const closeSpeech = () => {
    dispatch(downloadAsked(null));
    dispatch(languageAsked(null));
  };

  const pane = () => {
    if (selected === MANUAL_KEY) {
      return <Later file={laterWindows}>{({ ManualPane }) => <ManualPane />}</Later>;
    }

    if (selected === NOTES_KEY) {
      return <NotesPane />;
    }

    return selected ? <ChatPane key={selected} id={selected} /> : <EmptyPane hasContacts={hasContacts} />;
  };

  return (
    <div className={styles.layout} data-open={Boolean(selected)}>
      {/* A call goes on whichever chat is open: heard, and with a bar and a small video while its own isn't. */}
      <div className={styles.bar}>
        <PartBoundary><CallSound /></PartBoundary>
        <PartBoundary><CallBanner /></PartBoundary>
      </div>
      {/* The list and the open chat each on its own: when one can't be drawn, the other works on. */}
      <PartBoundary className={styles.side}>
        {/* With no chat open, the list is the page's main part (on a phone, all of it). */}
        <Sidebar className={styles.side} main={!selected} />
      </PartBoundary>
      <div className={styles.pane} role={selected ? 'main' : 'complementary'}>
        <PartBoundary
          of={selected}
          // The way back to the list, which the chat's header has otherwise (on a phone, only one of them shows).
          keep={selected && (
            <Button variant={ButtonVariant.Ghost} onClick={() => dispatch(selectConversation(null))}>
              {t('chat.back')}
            </Button>
          )}
        >
          {pane()}
        </PartBoundary>
      </div>
      <PartBoundary className={styles.under}><SmallVideo /></PartBoundary>
      <PartBoundary className={styles.under}><FloatingCall /></PartBoundary>
      <PartBoundary className={styles.under}><News /></PartBoundary>
      {/* Here rather than where it was opened: a chat's row moves or goes when the page makes it a favourite or
          archives it, and the page stays. */}
      {contactPage && (
        <LaterWindow file={laterWindows} onClose={closePage}>
          {({ ContactDialog }) => <ContactDialog key={contactPage} id={contactPage} onClose={closePage} />}
        </LaterWindow>
      )}
      {(asked || choosing) && (
        <LaterWindow file={laterWindows} onClose={closeSpeech}>
          {({ SpeechWindow }) => <SpeechWindow asked={asked} choosing={choosing} onClose={closeSpeech} />}
        </LaterWindow>
      )}
      <ReceivedInviteDialog />
      <RequestDialog />
    </div>
  );
};
