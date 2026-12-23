import { useEffect, useRef, useState } from 'react';
import { drawableEmojis } from '../../core/emoji/drawableEmojis.ts';
import { EmojiGroup } from '../../core/emoji/EmojiGroup.ts';
import { emojiIndex } from '../../core/emoji/emojiIndex.ts';
import { fitEmoji } from '../../core/emoji/fitEmoji.ts';
import { loadEmojiList } from '../../core/emoji/loadEmojiList.ts';
import { loadEmojiWords } from '../../core/emoji/loadEmojiWords.ts';
import { searchEmoji } from '../../core/emoji/searchEmoji.ts';
import type { EmojiWords } from '../../core/emoji/types.ts';
import { ENGLISH } from '../../core/i18n/languageFiles.ts';
import type { PlainKey } from '../../core/i18n/types.ts';
import { useFormat } from '../../hooks/useFormat.ts';
import { useHasKeyboard } from '../../hooks/useHasKeyboard.ts';
import { useRoving } from '../../hooks/useRoving.ts';
import { useT } from '../../hooks/useT.ts';
import { cx } from '../../utils/cx.ts';
import { Spinner } from '../Spinner/Spinner.tsx';
import { TextField } from '../TextField/TextField.tsx';
import { EmojiButton } from './EmojiButton.tsx';
import styles from './EmojiPicker.module.css';
import { Status } from '../Status/Status.tsx';

type Props = {
  onPick: (emoji: string) => void;
};

// Each group's tab: one of its emojis, and its name for screen readers and as its section's heading.
const GROUPS: { group: EmojiGroup; icon: string; name: PlainKey }[] = [
  { group: EmojiGroup.Smileys, icon: '😀', name: 'emojiPicker.smileys' },
  { group: EmojiGroup.People, icon: '👋', name: 'emojiPicker.people' },
  { group: EmojiGroup.Animals, icon: '🐻', name: 'emojiPicker.animals' },
  { group: EmojiGroup.Food, icon: '🍔', name: 'emojiPicker.food' },
  { group: EmojiGroup.Travel, icon: '🚗', name: 'emojiPicker.travel' },
  { group: EmojiGroup.Activities, icon: '⚽', name: 'emojiPicker.activities' },
  { group: EmojiGroup.Objects, icon: '💡', name: 'emojiPicker.objects' },
  { group: EmojiGroup.Symbols, icon: '🔣', name: 'emojiPicker.symbols' },
  { group: EmojiGroup.Flags, icon: '🏁', name: 'emojiPicker.flags' },
];

// Every emoji in Unicode's groups and order (only those this device can draw, each in its default colour), with
// tabs that jump to a group and a search by their words in the app's language and in English. An emoji put in the
// search box with the keyboard or the computer's emoji panel is picked at once. The emojis are text the device draws
// with its own font: nothing is downloaded but the list and the words, from the app's own site.
export const EmojiPicker = ({ onPick }: Props) => {
  const t = useT();
  const { language } = useFormat();
  const keyboard = useHasKeyboard();
  const [groups, setGroups] = useState<string[][] | null>(null);
  const [failed, setFailed] = useState(false);
  // The app's language's words, then English's.
  const [words, setWords] = useState<EmojiWords[]>([]);
  const [query, setQuery] = useState('');
  const [current, setCurrent] = useState(EmojiGroup.Smileys);
  const scroller = useRef<HTMLDivElement>(null);
  const sections = useRef<(HTMLElement | null)[]>([]);
  const tabs = useRef<HTMLDivElement>(null);
  // The groups' tabs and the emojis: one Tab stop each, arrows inside.
  const tabKeys = useRoving(tabs, 'button');
  const emojiKeys = useRoving(scroller, 'button');

  useEffect(() => {
    let gone = false;

    loadEmojiList().then((list) => {
      const drawable = drawableEmojis(list.groups);

      if (!gone) {
        setGroups(list.groups.map(group => group.filter(drawable).map(([emoji]) => emoji)));
      }
    }).catch(() => {
      if (!gone) {
        setFailed(true);
      }
    });

    return () => {
      gone = true;
    };
  }, []);

  useEffect(() => {
    let gone = false;
    const codes = language === ENGLISH ? [ENGLISH] : [language, ENGLISH];

    void Promise.all(codes.map(loadEmojiWords)).then((loaded) => {
      if (!gone) {
        setWords(loaded);
      }
    });

    return () => {
      gone = true;
    };
  }, [language]);

  const index = emojiIndex(words);
  const found = groups && query.trim() ? searchEmoji(index, groups.flat(), query) : null;

  // Its name in the app's language (English where it has none), for screen readers and as its tooltip.
  const nameOf = (emoji: string) => {
    const line = words.map(each => each[emoji]).find(Boolean);

    return line ? line.split('|', 1)[0] : emoji;
  };

  const type = (value: string) => {
    const emoji = fitEmoji(value);

    if (emoji) {
      onPick(emoji);

      return;
    }

    setQuery(value);
  };

  // The tab of the group at the top of the list follows the scroll.
  const scrolled = () => {
    const top = (scroller.current?.scrollTop ?? 0) + 1;
    const shown = sections.current.findLastIndex(section => section !== null && section.offsetTop <= top);

    setCurrent(Math.max(0, shown) as EmojiGroup);
  };

  const goTo = (group: EmojiGroup) => {
    setQuery('');
    setCurrent(group);
    requestAnimationFrame(() => {
      const section = sections.current[group];

      if (scroller.current && section) {
        scroller.current.scrollTop = section.offsetTop;
      }
    });
  };

  if (failed) {
    return <p className={styles.note}>{t('emojiPicker.failed')}</p>;
  }

  return (
    <div className={styles.picker}>
      <TextField
        label={t('emojiPicker.search')}
        value={query}
        onChange={type}
        placeholder={t('emojiPicker.placeholder')}
        autoFocus={keyboard}
      />
      <div ref={tabs} className={styles.tabs} role="group" aria-label={t('emojiPicker.groups')} {...tabKeys}>
        {GROUPS.map(({ group, icon, name }) => (
          <button
            key={group}
            type="button"
            className={cx(styles.tab, !found && current === group && styles.current)}
            tabIndex={-1}
            aria-label={t(name)}
            aria-current={!found && current === group ? true : undefined}
            title={t(name)}
            onClick={() => goTo(group)}
          >
            {icon}
          </button>
        ))}
      </div>
      <div ref={scroller} className={styles.list} onScroll={found ? undefined : scrolled} {...emojiKeys}>
        {!groups && <div className={styles.note}><Spinner label={t('emojiPicker.loading')} /></div>}
        {found && found.length > 0 && (
          <div className={styles.grid}>
            {found.map(emoji => (
              <EmojiButton key={emoji} emoji={emoji} name={nameOf(emoji)} onPick={onPick} />
            ))}
          </div>
        )}
        <Status className={styles.note}>{found && !found.length && t('emojiPicker.nothing')}</Status>
        {groups && !found && GROUPS.map(({ group, name }) => (
          <section
            key={group}
            ref={(element) => {
              sections.current[group] = element;
            }}
            aria-label={t(name)}
          >
            <h3 className={styles.heading}>{t(name)}</h3>
            <div className={styles.grid}>
              {groups[group].map(emoji => (
                <EmojiButton key={emoji} emoji={emoji} name={nameOf(emoji)} onPick={onPick} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};
