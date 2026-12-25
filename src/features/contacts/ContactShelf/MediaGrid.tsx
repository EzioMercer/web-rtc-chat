import { useRef } from 'react';
import { type Message, MessageKind } from '../../../core/chat/types.ts';
import { useRoving } from '../../../hooks/useRoving.ts';
import styles from './MediaGrid.module.css';
import { MediaTile } from './MediaTile.tsx';
import type { LineProps } from './types.ts';

type Props = LineProps & {
  messages: Message[];
};

// The photos and videos of a chat, a square each: one Tab stop, arrows move between them.
export const MediaGrid = ({ messages, ...line }: Props) => {
  const ref = useRef<HTMLUListElement>(null);
  const keys = useRoving(ref, '[aria-haspopup]');

  return (
    <ul ref={ref} className={styles.grid} {...keys}>
      {messages.map(message => message.kind === MessageKind.File && (
        <MediaTile key={message.id} {...line} file={message} />
      ))}
    </ul>
  );
};
