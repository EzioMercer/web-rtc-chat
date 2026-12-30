import { useRef } from 'react';
import { hasContent } from '../../../core/chat/hasContent.ts';
import type { FileMessage } from '../../../core/chat/types.ts';
import { useThumb } from '../../../hooks/useThumb.ts';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import styles from './NoteThumb.module.css';

type Props = {
  chat: string;
  file: FileMessage;
};

// A round video message's small picture, as small as a letter, for the quote of a reply to a part of it.
export const NoteThumb = ({ chat, file }: Props) => {
  const ref = useRef<HTMLSpanElement>(null);
  const url = useThumb(chat, file, hasContent(file), ref);

  return (
    <span ref={ref} className={styles.thumb} aria-hidden="true">
      {url ? <img src={url} alt="" /> : <Icon name="video" size={14} />}
    </span>
  );
};
