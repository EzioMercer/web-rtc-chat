import { type CSSProperties, useLayoutEffect, useRef, useState } from 'react';
import { useT } from '../../../hooks/useT.ts';
import { cx } from '../../../utils/cx.ts';
import { LONG_TEXT_LINES, MIN_LINE_CHARS } from '../config.ts';
import styles from './MessageText.module.css';

type Props = {
  text: string;
  // On our own bubble, whose colour the accent doesn't stand out on.
  mine: boolean;
};

// Whether a text could take more than LONG_TEXT_LINES lines in the narrowest bubble: only those are measured.
const mightBeLong = (text: string) => text.length > LONG_TEXT_LINES * MIN_LINE_CHARS
  || text.split('\n').length > LONG_TEXT_LINES;

// A chat text in its own direction. A long one shows its first LONG_TEXT_LINES lines and Show more, which shows the
// rest in place; whether it was opened isn't kept.
export const MessageText = ({ text, mine }: Props) => {
  const t = useT();
  const ref = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  const clamp = !open && mightBeLong(text);

  // Measured, so the lines are the ones on screen: the bubble's width decides how many a text takes.
  useLayoutEffect(() => {
    const span = ref.current;

    if (!clamp || !span) {
      setCut(false);

      return undefined;
    }

    const check = () => setCut(span.scrollHeight > span.clientHeight + 1);

    const observer = new ResizeObserver(check);

    check();
    observer.observe(span);

    return () => observer.disconnect();
  }, [clamp, text]);

  return (
    <>
      <span
        ref={ref}
        className={cx(styles.text, clamp && styles.clamped)}
        style={clamp ? { '--lines': LONG_TEXT_LINES } as CSSProperties : undefined}
        dir="auto"
      >
        {text}
      </span>
      {cut && (
        <button
          className={cx(styles.more, mine && styles.onMine)}
          type="button"
          // Only opens the text: a tap elsewhere on the bubble opens its menu.
          onClick={(e) => {
            e.stopPropagation();
            setOpen(true);
          }}
        >
          {t('chat.showMore')}
        </button>
      )}
    </>
  );
};
