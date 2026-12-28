import { useEffect, useRef, useState } from 'react';
import { MAX_FOUND, SEARCH_PAGE } from '../../../core/search/config.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { useToday } from '../../../hooks/useToday.ts';
import { contactName } from '../../../store/contacts/contactName.ts';
import { searchMessages } from '../../../store/thunks/search/searchMessages.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { announce } from '../../../ui/Hidden/announce.ts';
import { Spinner } from '../../../ui/Spinner/Spinner.tsx';
import { Status } from '../../../ui/Status/Status.tsx';
import { plainText } from '../../../utils/plainText.ts';
import { ContactGroup } from '../../contacts/ContactList/ContactGroup.tsx';
import { NotesRow } from '../../contacts/NotesRow/NotesRow.tsx';
import { matchesContact } from '../../contacts/matchesContact.ts';
import { FoundRow } from '../FoundRow/FoundRow.tsx';
import { useAnswer } from '../useAnswer.ts';
import styles from './SearchResults.module.css';

type Props = {
  typed: string;
};

// What the search above the chat list finds, in the list's place: contacts by their names and numbers, then messages of
// every chat, the newest first, more of them as the end comes near.
export const SearchResults = ({ typed }: Props) => {
  const t = useT();
  const format = useFormat();
  const today = useToday();
  const language = useAppSelector(state => state.app.language);
  const contacts = useAppSelector(state => state.contacts.list);
  const [pages, setPages] = useState(1);
  const limit = pages * SEARCH_PAGE;
  const answer = useAnswer(typed, limit, searchMessages);
  const list = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);

  const collator = new Intl.Collator(language);
  const people = contacts
    .filter(contact => matchesContact(contact, typed))
    .sort((a, b) => collator.compare(contactName(a, t), contactName(b, t)));
  const notes = plainText(t('notes.title')).includes(plainText(typed.trim()));
  const found = answer?.found ?? [];
  // As many as were asked for: there may be more (what nobody scrolls through isn't asked for).
  const more = found.length === limit && limit < MAX_FOUND;
  const nothing = answer !== null && answer.found !== null && !found.length && !people.length && !notes;
  const total = found.length ? `${format.number(found.length)}${more ? '+' : ''}` : '';

  // Another search starts at its top, with its first page.
  const [searched, setSearched] = useState(typed);

  if (searched !== typed) {
    setSearched(typed);
    setPages(1);
  }

  useEffect(() => {
    list.current?.scrollTo(0, 0);
  }, [typed]);

  // How many it found is said (a list that changes isn't).
  useEffect(() => {
    if (total) {
      announce(t('search.found', { total }));
    }
  }, [total, t]);

  useEffect(() => {
    if (!more || !end.current) {
      return undefined;
    }

    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setPages(found.length / SEARCH_PAGE + 1),
      { root: list.current, rootMargin: '100% 0px' },
    );

    observer.observe(end.current);

    return () => observer.disconnect();
  }, [more, found.length]);

  return (
    <div ref={list} className={styles.results} role="region" aria-label={t('search.results')}>
      {notes && <NotesRow />}
      <ContactGroup title={t('contactList.title')} contacts={people} />
      {found.length > 0 && (
        <>
          <h2 className={styles.title}>{t('chat.messages')}</h2>
          <ul className={styles.list}>
            {found.map(message => (
              <FoundRow key={`${message.chat} ${message.id}`} found={message} typed={typed} today={today} />
            ))}
          </ul>
        </>
      )}
      {(more || answer === null) && <div ref={end} className={styles.wait}><Spinner label={t('search.going')} /></div>}
      <Status className={styles.none}>
        {nothing && t('search.none')}
        {answer?.found === null && t('search.failed')}
      </Status>
    </div>
  );
};
