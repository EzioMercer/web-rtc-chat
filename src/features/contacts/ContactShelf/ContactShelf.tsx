import type { PlainKey } from '../../../core/i18n/types.ts';
import { Shelf } from '../../../core/chat/Shelf.ts';
import { type Message, MessageKind } from '../../../core/chat/types.ts';
import { useT } from '../../../hooks/useT.ts';
import { useToday } from '../../../hooks/useToday.ts';
import { Spinner } from '../../../ui/Spinner/Spinner.tsx';
import { Status } from '../../../ui/Status/Status.tsx';
import styles from './ContactShelf.module.css';
import { FileLine } from './FileLine.tsx';
import { LinkLine } from './LinkLine.tsx';
import { MediaGrid } from './MediaGrid.tsx';
import { useShelf } from './useShelf.ts';
import { VoiceLine } from './VoiceLine.tsx';

type Props = {
  // The contact, and what they are called here.
  chat: string;
  name: string;
  shelf: Shelf;
};

const EMPTY: Record<Shelf, PlainKey> = {
  [Shelf.Media]: 'contactPage.noMedia',
  [Shelf.Files]: 'contactPage.noFiles',
  [Shelf.Voice]: 'contactPage.noVoice',
  [Shelf.Links]: 'contactPage.noLinks',
};

// One of the lists of our chat with a contact (see useShelf), the newest first: a line each, photos and videos in a
// grid.
export const ContactShelf = ({ chat, name, shelf }: Props) => {
  const t = useT();
  const today = useToday();
  const { messages, more, endRef } = useShelf(chat, shelf);

  const line = (message: Message) => {
    if (message.kind === MessageKind.File && shelf !== Shelf.Links) {
      const Line = shelf === Shelf.Files ? FileLine : VoiceLine;

      return <Line key={message.id} chat={chat} name={name} file={message} today={today} />;
    }

    return message.kind === MessageKind.File || message.kind === MessageKind.Text
      ? <LinkLine key={message.id} chat={chat} name={name} message={message} today={today} />
      : null;
  };

  const list = shelf === Shelf.Media
    ? <MediaGrid chat={chat} name={name} messages={messages} today={today} />
    : <ul className={styles.list}>{messages.map(line)}</ul>;

  return (
    <>
      {messages.length > 0 && list}
      <Status className={styles.empty}>{!more && !messages.length && t(EMPTY[shelf])}</Status>
      <div ref={endRef} className={styles.end}>{more && <Spinner label={t('common.loading')} />}</div>
    </>
  );
};
