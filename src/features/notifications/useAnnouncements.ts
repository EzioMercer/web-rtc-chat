import { useEffect, useEffectEvent } from 'react';
import { MessageAuthor } from '../../core/chat/types.ts';
import { isSnoozed } from '../../core/contacts/isSnoozed.ts';
import { now } from '../../core/time/now.ts';
import { MANUAL_KEY } from '../../core/webrtc/config.ts';
import { useT } from '../../hooks/useT.ts';
import { CallStatus } from '../../store/call/types.ts';
import { store } from '../../store/store.ts';
import { useAppSelector } from '../../store/useAppSelector.ts';
import { announce } from '../../ui/Hidden/announce.ts';
import { quotePreview } from '../chat/ReplyQuote/quotePreview.ts';
import type { Arrived } from './arrivedSince.ts';
import { chatName } from './chatName.ts';
import { useArrivals } from './useArrivals.ts';

// More than this many at once in the open chat: only how many, not each one's words.
const MAX_READ = 3;

// A long text's beginning is enough: the rest is in the chat.
const MAX_CHARS = 300;

const short = (text: string) => (text.length > MAX_CHARS ? `${text.slice(0, MAX_CHARS)}…` : text);

// What happens by itself, said to screen readers: messages from the other side (in the open chat their words, in
// others only whose they are, and nothing from a snoozed one), the app's notes in the open chat (a call that ended or
// was missed), and a call coming in or answered.
export const useAnnouncements = () => {
  const t = useT();
  const caller = useAppSelector(state => state.call.key);
  const status = useAppSelector(state => state.call.status);

  const sayMessages = (arrived: Arrived) => {
    const { ui, contacts: { list } } = store.getState();

    arrived.forEach((messages, key) => {
      const name = chatName(list, key, t);
      const contact = list.find(({ id }) => id === key);
      const theirs = messages.filter(({ from }) => from === MessageAuthor.Peer);

      if (key === ui.selected && messages.length <= MAX_READ) {
        messages.forEach((message) => {
          const text = short(quotePreview(t, message));

          announce(message.from === MessageAuthor.Peer ? t('announce.message', { name, text }) : text);
        });
      } else if (theirs.length && (key === ui.selected || !contact || !isSnoozed(contact, now()))) {
        announce(t('announce.more', { name, count: theirs.length }));
      }
    });
  };

  const sayCall = useEffectEvent(() => {
    const manual = caller === MANUAL_KEY;
    const name = caller ? chatName(store.getState().contacts.list, caller, t) : '';

    if (status === CallStatus.Incoming) {
      announce(manual ? t('call.bannerIncomingManual') : t('call.bannerIncoming', { name }), true);
    } else if (status === CallStatus.Active) {
      announce(manual ? t('call.bannerActiveManual') : t('call.bannerActive', { name }));
    }
  });

  useArrivals(sayMessages);
  useEffect(() => sayCall(), [status]);
};
