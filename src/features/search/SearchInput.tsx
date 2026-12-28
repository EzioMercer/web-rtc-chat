import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type Ref } from 'react';
import { MAX_SEARCH } from '../../core/search/config.ts';
import { isAndroid } from '../../utils/isAndroid.ts';

type Props = {
  className?: string;
  // What it searches, for screen readers.
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
  onKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void;
  ref?: Ref<HTMLInputElement>;
};

const LATIN = /\p{Script=Latin}/u;

// Whether what changed is only the sound of a word, in Latin letters, before its Chinese or Japanese characters are
// chosen: nothing to search for yet. Android's keyboards write every word that way, also an English one.
const isUnderway = ({ nativeEvent }: FormEvent<HTMLInputElement>) => {
  const { isComposing, data } = nativeEvent as InputEvent;

  return isComposing && LATIN.test(data ?? '') && !isAndroid();
};

// The field of a search. What is typed is told as it is typed, or once its characters are chosen (see isUnderway).
export const SearchInput = ({ className, label, placeholder, value, onChange, autoFocus, onKeyDown, ref }: Props) => {
  const [shown, setShown] = useState(value);
  const told = useRef(value);

  const tell = (text: string) => {
    told.current = text;
    onChange(text);
  };

  // Changed by something else (the search was ended).
  useEffect(() => {
    if (value !== told.current) {
      told.current = value;
      setShown(value);
    }
  }, [value]);

  return (
    <input
      ref={ref}
      className={className}
      type="search"
      aria-label={label}
      placeholder={placeholder}
      value={shown}
      maxLength={MAX_SEARCH}
      autoFocus={autoFocus}
      autoComplete="off"
      autoCapitalize="off"
      autoCorrect="off"
      spellCheck={false}
      enterKeyHint="search"
      // Empty, its hint stands where the page's words begin.
      dir={shown ? 'auto' : undefined}
      onChange={(e) => {
        setShown(e.target.value);

        if (!isUnderway(e)) {
          tell(e.target.value);
        }
      }}
      onCompositionEnd={e => tell(e.currentTarget.value)}
      onKeyDown={onKeyDown}
    />
  );
};
