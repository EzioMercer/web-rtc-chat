import { NOTES_KEY } from '../../../core/chat/config.ts';
import { MessageAuthor } from '../../../core/chat/types.ts';
import { shownName } from '../../../core/contacts/shownName.ts';
import type { Found } from '../../../core/search/types.ts';
import { MANUAL_KEY } from '../../../core/webrtc/config.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { contactName } from '../../../store/contacts/contactName.ts';
import { showInChat } from '../../../store/thunks/chat/showInChat.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Avatar } from '../../../ui/Avatar/Avatar.tsx';
import type { IconName } from '../../../ui/Icon/paths.ts';
import { Marked } from '../../../ui/Marked/Marked.tsx';
import { FoundKind } from './FoundKind.tsx';
import styles from './FoundRow.module.css';

type Props = {
  found: Found;
  // What was searched for, to light up where it opens.
  typed: string;
  today: number;
};

// Pictures of the chats that are no contact's.
const ICONS: Record<string, IconName> = {
  [NOTES_KEY]: 'bookmark',
  [MANUAL_KEY]: 'link',
};

// A message a search found: its chat, when it was, and what of it was found. A tap opens the chat there.
export const FoundRow = ({ found, typed, today }: Props) => {
  const t = useT();
  const format = useFormat();
  const dispatch = useAppDispatch();
  const contact = useAppSelector(state => state.contacts.list.find(({ id }) => id === found.chat));

  const chatName = () => {
    if (contact) {
      return contactName(contact, t);
    }

    return found.chat === NOTES_KEY ? t('notes.title') : t('contacts.manual');
  };

  return (
    <li>
      <button
        className={styles.row}
        type="button"
        onClick={() => void dispatch(showInChat({ key: found.chat, id: found.id, words: typed }))}
      >
        <Avatar
          picture={contact?.picture}
          name={contact && shownName(contact)}
          icon={ICONS[found.chat]}
          size={36}
        />
        <span className={styles.body}>
          <span className={styles.top}>
            <span className={styles.name}>{chatName()}</span>
            {' '}
            <span className={styles.when}>
              {format.startOfDay(found.at) === today ? format.time(found.at) : format.day(found.at, today)}
            </span>
          </span>
          {' '}
          <span className={styles.text}>
            {found.from === MessageAuthor.Me && found.chat !== NOTES_KEY && (
              <span className={styles.mine}>{t('search.mine')}</span>
            )}
            <FoundKind found={found} />
            <bdi><Marked text={found.text} spans={found.spans} className={styles.lit} /></bdi>
          </span>
        </span>
      </button>
    </li>
  );
};
