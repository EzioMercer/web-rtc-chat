import { type CSSProperties, useLayoutEffect, useRef, useState } from 'react';
import type { ReplyPart } from '../../../core/chat/types.ts';
import { cx } from '../../../utils/cx.ts';
import { LONG_TEXT_LINES, MIN_LINE_CHARS } from '../config.ts';
import { ShowMore } from '../ShowMore/ShowMore.tsx';
import styles from './MessageText.module.css';

type Props = {
  text: string;
  // On our own bubble, whose colour the accent doesn't stand out on.
  mine: boolean;
  // Words of it a reply's quote went to, standing out for a moment: they are there (see fitsPart).
  lit?: ReplyPart;
};

// Whether a text could take more than LONG_TEXT_LINES lines in the narrowest bubble: only those are measured.
const mightBeLong = (text: string) => text.length > LONG_TEXT_LINES * MIN_LINE_CHARS
  || text.split('\n').length > LONG_TEXT_LINES;

// A chat text in its own direction. A long one shows its first LONG_TEXT_LINES lines and Show more, which shows the
// rest in place; whether it was opened isn't kept. `data-text` marks the words alone, for choosing some of them to
// answer (see selectedWords).
export const MessageText = ({ text, mine, lit }: Props) => {
  const ref = useRef<HTMLSpanElement>(null);
  const litRef = useRef<HTMLElement>(null);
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

  // Words gone to under Show more open it; then they are put in the middle of the list (the bubble may be taller
  // than it).
  useLayoutEffect(() => {
    const span = ref.current;
    const words = litRef.current;

    if (!lit || !span || !words) {
      return;
    }

    if (clamp && words.getBoundingClientRect().bottom > span.getBoundingClientRect().bottom + 1) {
      setOpen(true);

      return;
    }

    words.scrollIntoView({ block: 'center' });
  }, [lit, clamp]);

  return (
    <>
      <span
        ref={ref}
        className={cx(styles.text, clamp && styles.clamped)}
        style={clamp ? { '--lines': LONG_TEXT_LINES } as CSSProperties : undefined}
        dir="auto"
        data-text=""
      >
        {lit?.at !== undefined
          ? (
              <>
                {text.slice(0, lit.at)}
                <mark ref={litRef} className={cx(styles.lit, mine && styles.litMine)}>
                  {text.slice(lit.at, lit.at + lit.text.length)}
                </mark>
                {text.slice(lit.at + lit.text.length)}
              </>
            )
          : text}
      </span>
      {cut && <ShowMore mine={mine} onShow={() => setOpen(true)} />}
    </>
  );
};
