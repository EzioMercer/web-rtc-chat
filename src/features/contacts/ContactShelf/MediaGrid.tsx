import { type CSSProperties, type FocusEvent, useEffect, useRef } from 'react';
import { MessageKind } from '../../../core/chat/types.ts';
import { useRoving } from '../../../hooks/useRoving.ts';
import styles from './MediaGrid.module.css';
import { MediaTile } from './MediaTile.tsx';
import { MonthSection } from './MonthSection.tsx';
import type { LineProps, ShelfMonth } from './types.ts';

type Props = LineProps & {
  months: ShelfMonth[];
  // How many of the first month's photos are before those drawn: the grid keeps its columns when they come.
  skipped: number;
  onMonth: (start: number) => void;
};

const TILES = '[aria-haspopup]';

// Of the months' names, Tab stops only at that of the photo it stops at.
const settleNames = (grid: HTMLElement | null) => {
  const month = grid?.querySelector(`${TILES}[tabindex="0"]`)?.closest('section');

  grid?.querySelectorAll<HTMLElement>('h3 > button').forEach((name) => {
    name.tabIndex = name.closest('section') === month ? 0 : -1;
  });
};

// The photos and videos of a chat, a square each, month by month: one Tab stop after their month's name, arrows move
// between them, on into the next month too.
export const MediaGrid = ({ months, skipped, onMonth, ...line }: Props) => {
  const ref = useRef<HTMLDivElement>(null);
  const keys = useRoving(ref, TILES);

  // After every drawing, as useRoving does.
  useEffect(() => settleNames(ref.current));

  return (
    <div
      ref={ref}
      className={styles.media}
      onKeyDown={keys.onKeyDown}
      onFocus={(e: FocusEvent) => {
        keys.onFocus(e);
        settleNames(ref.current);
      }}
    >
      {months.map(({ start, messages }, i) => (
        <MonthSection key={start} start={start} onName={onMonth} roving>
          <ul className={styles.grid} style={{ '--skipped': i === 0 ? skipped : 0 } as CSSProperties}>
            {messages.map(message => message.kind === MessageKind.File && (
              <MediaTile key={message.id} {...line} file={message} />
            ))}
          </ul>
        </MonthSection>
      ))}
    </div>
  );
};
