import { useEffect, useEffectEvent } from 'react';
import { MANUAL_KEY } from '../../core/webrtc/config.ts';
import { useT } from '../../hooks/useT.ts';
import { CallStatus } from '../../store/call/types.ts';
import { contactName } from '../../store/contacts/contactName.ts';
import { store } from '../../store/store.ts';
import { announce } from '../../ui/Hidden/announce.ts';
import { quotePreview } from '../chat/ReplyQuote/quotePreview.ts';
import { arrivedSince, type Arrived } from './arrivedSince.ts';
import { MessageAuthor } from '../../core/chat/types.ts';

// Messages that come together (a contact who was away) are said together: waited for this long after the first (ms).
const GATHER_MS = 400;

// More than this many at once in the open chat: only how many, not each one's words.
const MAX_READ = 3;

// A long text's beginning is enough: the rest is in the chat.
const MAX_CHARS = 300;

const short = (text: string) => (text.length > MAX_CHARS ? `${text.slice(0, MAX_CHARS)}…` : text);

// What happens by itself, said to screen readers: messages from the other side (in the open chat their words, in
// others only whose they are), the app's notes in the open chat (a call that ended or was missed), and a call coming in
// or answered.
export const useAnnouncements = () => {
  const t = useT();

  const nameOf = (key: string) => {
    const contact = store.getState().contacts.list.find(({ id }) => id === key);

    return key === MANUAL_KEY ? t('contacts.manual') : contact ? contactName(contact, t) : t('call.someone');
  };

  const sayMessages = useEffectEvent((arrived: Arrived) => {
    const open = store.getState().ui.selected;

    arrived.forEach((messages, key) => {
      const name = nameOf(key);
      const theirs = messages.filter(({ from }) => from === MessageAuthor.Peer);

      if (key === open && messages.length <= MAX_READ) {
        messages.forEach((message) => {
          const text = short(quotePreview(t, message));

          announce(message.from === MessageAuthor.Peer ? t('announce.message', { name, text }) : text);
        });
      } else if (theirs.length) {
        announce(t('announce.more', { name, count: theirs.length }));
      }
    });
  });

  const sayCall = useEffectEvent((key: string, status: CallStatus) => {
    const manual = key === MANUAL_KEY;

    if (status === CallStatus.Incoming) {
      announce(manual ? t('call.bannerIncomingManual') : t('call.bannerIncoming', { name: nameOf(key) }), true);
    } else if (status === CallStatus.Active) {
      announce(manual ? t('call.bannerActiveManual') : t('call.bannerActive', { name: nameOf(key) }));
    }
  });

  useEffect(() => {
    let { conversations } = store.getState().chat;
    let { status } = store.getState().call;
    let timer = 0;

    const stop = store.subscribe(() => {
      const { chat, call, backup } = store.getState();

      if (call.status !== status) {
        status = call.status;

        if (call.key) {
          sayCall(call.key, status);
        }
      }

      // A restore puts whole chats back: nothing new came.
      if (backup.running) {
        window.clearTimeout(timer);
        timer = 0;
        conversations = chat.conversations;
      } else if (chat.conversations !== conversations && !timer) {
        const before = conversations;

        timer = window.setTimeout(() => {
          timer = 0;
          conversations = store.getState().chat.conversations;
          sayMessages(arrivedSince(before, conversations));
        }, GATHER_MS);
      }
    });

    return () => {
      stop();
      window.clearTimeout(timer);
    };
  }, []);
};
