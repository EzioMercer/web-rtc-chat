import { useEffect, useEffectEvent, useRef } from 'react';
import { chatOf } from '../../core/chat/chatOf.ts';
import { MessageKind } from '../../core/chat/types.ts';
import { systemNotices } from '../../core/notifications/systemNotices.ts';
import { NoticeTag } from '../../core/notifications/types.ts';
import { useInFront } from '../../hooks/useInFront.ts';
import { useT } from '../../hooks/useT.ts';
import { CallStatus } from '../../store/call/types.ts';
import { store } from '../../store/store.ts';
import { useAppSelector } from '../../store/useAppSelector.ts';
import { chatName } from './chatName.ts';

// Whether the last thing noted in a chat is that a call was missed.
const justMissed = (key: string) => {
  const last = chatOf(store.getState().chat, key).messages.at(-1);

  return last?.kind === MessageKind.Text && last.notice?.key === 'notice.missedCall';
};

// A call that rings while they are in another tab or program, in a notification of the system's: gone once it is
// answered or they come to the app, or saying that it was missed. Also from a snoozed chat: its calls ring. Returns
// whose call it is about.
export const useCallNotice = () => {
  const t = useT();
  const on = useAppSelector(state => state.settings.notifications.system);
  const names = useAppSelector(state => state.settings.notifications.names);
  const key = useAppSelector(state => state.call.key);
  const ringing = useAppSelector(state => state.call.status === CallStatus.Incoming);
  const front = useInFront();
  const caller = useRef<string | null>(null);
  const shown = useRef(false);

  const show = (text: string, rings: boolean) => {
    const name = names && caller.current ? chatName(store.getState().contacts.list, caller.current, t) : '';

    shown.current = true;
    void systemNotices.show(NoticeTag.Call, {
      title: name || text,
      body: name && text,
      // A missed one has rung already.
      silent: !rings,
      again: rings,
      stays: rings,
    });
  };

  const update = useEffectEvent(() => {
    if (ringing) {
      caller.current = key;
    }

    if (on && !front && ringing) {
      show(t('news.call'), true);
    } else if (shown.current && !front && caller.current && justMissed(caller.current)) {
      show(t('news.missedCall'), false);
    } else if (shown.current) {
      shown.current = false;
      void systemNotices.close(NoticeTag.Call);
    }
  });

  useEffect(() => update(), [ringing, front, on]);

  return () => caller.current;
};
