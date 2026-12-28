import { useState } from 'react';
import type { PlainKey } from '../../../core/i18n/types.ts';
import { Shelf } from '../../../core/chat/Shelf.ts';
import { type Message, MessageKind } from '../../../core/chat/types.ts';
import { useT } from '../../../hooks/useT.ts';
import { useToday } from '../../../hooks/useToday.ts';
import { Spinner } from '../../../ui/Spinner/Spinner.tsx';
import { Status } from '../../../ui/Status/Status.tsx';
import { DateDialog } from '../../chat/DateDialog/DateDialog.tsx';
import styles from './ContactShelf.module.css';
import { FileLine } from './FileLine.tsx';
import { LinkLine } from './LinkLine.tsx';
import { MediaGrid } from './MediaGrid.tsx';
import { MonthSection } from './MonthSection.tsx';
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

// One of the lists of our chat with a contact (see useShelf), the newest first, month by month: a line each, photos and
// videos in a grid. A month's name opens a calendar of the months that have something on the list, to go to one.
export const ContactShelf = ({ chat, name, shelf }: Props) => {
  const t = useT();
  const today = useToday();
  const { months, skipped, newer, older, listRef, newerRef, olderRef, goTo } = useShelf(chat, shelf);
  // The month whose name was tapped, to go to another from.
  const [leaving, setLeaving] = useState<number | null>(null);

  const line = (message: Message) => {
    if (message.kind === MessageKind.File && shelf !== Shelf.Links) {
      const Line = shelf === Shelf.Files ? FileLine : VoiceLine;

      return <Line key={message.id} chat={chat} name={name} file={message} today={today} />;
    }

    return message.kind === MessageKind.File || message.kind === MessageKind.Text
      ? <LinkLine key={message.id} chat={chat} name={name} message={message} today={today} />
      : null;
  };

  return (
    <div ref={listRef}>
      {newer && <div ref={newerRef} className={styles.end}><Spinner label={t('common.loading')} /></div>}
      {shelf === Shelf.Media
        ? <MediaGrid chat={chat} name={name} today={today} months={months} skipped={skipped} onMonth={setLeaving} />
        : months.map(({ start, messages }) => (
            <MonthSection key={start} start={start} onName={setLeaving}>
              <ul className={styles.list}>{messages.map(line)}</ul>
            </MonthSection>
          ))}
      <Status className={styles.empty}>{!newer && !older && !months.length && t(EMPTY[shelf])}</Status>
      {older && <div ref={olderRef} className={styles.end}><Spinner label={t('common.loading')} /></div>}
      {leaving !== null && (
        <DateDialog
          convKey={chat}
          shelf={shelf}
          at={leaving}
          onClose={() => setLeaving(null)}
          onPick={month => goTo(month, () => setLeaving(null))}
        />
      )}
    </div>
  );
};
