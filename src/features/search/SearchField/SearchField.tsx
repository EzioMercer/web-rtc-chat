import { useRef } from 'react';
import { useT } from '../../../hooks/useT.ts';
import { searchChanged } from '../../../store/ui/uiSlice.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import { SearchInput } from '../SearchInput.tsx';
import styles from './SearchField.module.css';

// The search above the chat list: with something in it, what it finds takes the list's place (see SearchResults), until
// X, Escape or going back.
export const SearchField = () => {
  const t = useT();
  const dispatch = useAppDispatch();
  const typed = useAppSelector(state => state.ui.search);
  const input = useRef<HTMLInputElement>(null);

  const end = () => dispatch(searchChanged(''));

  return (
    <search className={styles.field}>
      <Icon name="search" size={18} />
      <SearchInput
        ref={input}
        className={styles.input}
        label={t('search.label')}
        placeholder={t('contactList.search')}
        value={typed}
        onChange={text => dispatch(searchChanged(text))}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && typed) {
            e.preventDefault();
            end();
          }
        }}
      />
      {typed && (
        <IconButton
          icon="close"
          label={t('search.clear')}
          onClick={() => {
            end();
            input.current?.focus();
          }}
        />
      )}
    </search>
  );
};
