import type { ReactNode } from 'react';
import { type Message, MessageKind } from '../../../core/chat/types.ts';
import { useRtl } from '../../../hooks/useRtl.ts';
import { useT } from '../../../hooks/useT.ts';
import { LocationBubble } from '../../location/LocationBubble/LocationBubble.tsx';
import { FileBubble } from '../FileBubble/FileBubble.tsx';
import { MessageText } from '../MessageText/MessageText.tsx';
import styles from './MessageRow.module.css';
import type { Lit } from './types.ts';

type Props = {
  convKey: string;
  message: Message;
  // Keeps the end of the words clear of the time in the corner.
  room: ReactNode;
  // Words of it that were gone to.
  lit?: Lit;
};

// What a message says or holds. A kind this version doesn't know was saved by a newer one: it stays saved as it is,
// shown as a note.
export const MessageContent = ({ convKey, message, room, lit }: Props) => {
  const t = useT();
  const rtl = useRtl();

  // Their own direction: an English message in an Arabic app still reads left to right, its "!" at the end. Made anew
  // when the page's direction turns: Chrome would keep drawing it the old way.
  const words = (text: string) => <MessageText key={rtl ? 'rtl' : 'ltr'} text={text} lit={lit} />;

  switch (message.kind) {
    case MessageKind.File:
      return (
        <>
          <FileBubble chat={convKey} file={message} room={message.caption === undefined && room} lit={lit} />
          {message.caption !== undefined && (
            <div className={styles.caption}>
              {words(message.caption)}
              {room}
            </div>
          )}
        </>
      );
    case MessageKind.Text:
      return (
        <>
          {words(message.notice ? t(message.notice) : message.text)}
          {room}
        </>
      );
    case MessageKind.Location:
      return <LocationBubble chat={convKey} location={message} />;
    default:
      return <i>{t('chat.newerVersion')}</i>;
  }
};
