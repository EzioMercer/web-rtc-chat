import { useEffect, useRef, useState } from 'react';
import type { PlainKey } from '../../../core/i18n/types.ts';
import { MAX_FOUND, SEARCH_PAGE } from '../../../core/search/config.ts';
import { SearchScope } from '../../../core/search/SearchScope.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { useToday } from '../../../hooks/useToday.ts';
import { contactName } from '../../../store/contacts/contactName.ts';
import { searchMessages } from '../../../store/thunks/search/searchMessages.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { announce } from '../../../ui/Hidden/announce.ts';
import { SegmentedControl } from '../../../ui/SegmentedControl/SegmentedControl.tsx';
import { Spinner } from '../../../ui/Spinner/Spinner.tsx';
import { Status } from '../../../ui/Status/Status.tsx';
import { plainText } from '../../../utils/plainText.ts';
import { ContactGroup } from '../../contacts/ContactList/ContactGroup.tsx';
import { NotesRow } from '../../contacts/NotesRow/NotesRow.tsx';
import { matchesContact } from '../../contacts/matchesContact.ts';
import { useSpeechProgress } from '../../speech/useSpeechProgress.ts';
import { FoundRow } from '../FoundRow/FoundRow.tsx';
import { useAnswer } from '../useAnswer.ts';
import styles from './SearchResults.module.css';

type Props = {
  typed: string;
};

const SCOPES: { value: SearchScope; key: PlainKey }[] = [
  { value: SearchScope.All, key: 'search.all' },
  { value: SearchScope.Text, key: 'search.text' },
  { value: SearchScope.Voice, key: 'search.voice' },
];

// What the search above the chat list finds, in the list's place: contacts by their names and numbers, then messages of
// every chat, the newest first, more of them as the end comes near. Once some voice messages have a text (see
// core/speech), only what is written, or only what is said, can be looked through.
export const SearchResults = ({ typed }: Props) => {
  const t = useT();
  const format = useFormat();
  const today = useToday();
  const language = useAppSelector(state => state.app.language);
  const contacts = useAppSelector(state => state.contacts.list);
  const [scope, setScope] = useState(SearchScope.All);
  const [pages, setPages] = useState(1);
  const limit = pages * SEARCH_PAGE;
  const answer = useAnswer(typed, scope, limit, searchMessages);
  const list = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);

  // What is said can be looked for apart, once there is any text of it; voice messages without one can't be found.
  const voices = useSpeechProgress(true);
  const isSpoken = voices !== null && voices.texts > 0;
  const unheard = isSpoken && scope !== SearchScope.Text ? voices.all - voices.done : 0;
  const onlyVoice = scope === SearchScope.Voice;

  const collator = new Intl.Collator(language);
  const people = onlyVoice
    ? []
    : contacts
        .filter(contact => matchesContact(contact, typed))
        .sort((a, b) => collator.compare(contactName(a, t), contactName(b, t)));
  const notes = !onlyVoice && plainText(t('notes.title')).includes(plainText(typed.trim()));
  const found = answer?.found ?? [];
  // As many as were asked for: there may be more (what nobody scrolls through isn't asked for).
  const more = found.length === limit && limit < MAX_FOUND;
  const nothing = answer !== null && answer.found !== null && !found.length && !people.length && !notes;
  const total = found.length ? `${format.number(found.length)}${more ? '+' : ''}` : '';

  // Another search starts at its top, with its first page.
  const [searched, setSearched] = useState({ typed, scope });

  if (searched.typed !== typed || searched.scope !== scope) {
    setSearched({ typed, scope });
    setPages(1);
  }

  useEffect(() => {
    list.current?.scrollTo(0, 0);
  }, [typed, scope]);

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
      {isSpoken && (
        <div className={styles.scope}>
          <SegmentedControl
            label={t('search.scope')}
            options={SCOPES.map(({ value, key }) => ({ value, label: t(key) }))}
            value={scope}
            onChange={setScope}
            wide
          />
        </div>
      )}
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
      {unheard > 0 && answer !== null && !more && (
        <p className={styles.unheard}>{t('search.unheard', { total: format.number(unheard) })}</p>
      )}
      <Status className={styles.none}>
        {nothing && t('search.none')}
        {answer?.found === null && t('search.failed')}
      </Status>
    </div>
  );
};
