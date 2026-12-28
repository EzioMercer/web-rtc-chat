import { type ReactNode, type Ref, useId } from 'react';
import { MessageAuthor } from '../../../core/chat/types.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { showInChat } from '../../../store/thunks/chat/showInChat.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import styles from './ContactShelf.module.css';
import type { LineProps, Listed } from './types.ts';

type Props = LineProps & {
  message: Listed;
  ref?: Ref<HTMLDivElement>;
  children: ReactNode;
};

// One line of a list: what it is about, whose it is and when, and a button that shows it in the chat.
export const ShelfLine = ({ chat, name, today, message, ref, children }: Props) => {
  const t = useT();
  const format = useFormat();
  const dispatch = useAppDispatch();
  const { id, from, at } = message;
  const when = useId();

  return (
    <li className={styles.line} data-item={id}>
      <div ref={ref} className={styles.what}>
        {children}
        <span id={when} className={styles.when}>
          <bdi>{from === MessageAuthor.Me ? t('quote.you') : name}</bdi>
          {` · ${format.day(at, today)} · ${format.time(at)}`}
        </span>
      </div>
      <IconButton
        icon="chat"
        label={t('contactPage.showInChat')}
        describedBy={when}
        onClick={() => void dispatch(showInChat({ key: chat, id, focus: true }))}
      />
    </li>
  );
};
