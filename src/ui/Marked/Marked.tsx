import { Fragment, type Ref } from 'react';
import type { Span } from '../../core/search/types.ts';

type Props = {
  text: string;
  // Which of it stands out: in its order, none overlapping.
  spans: Span[];
  // How.
  className: string;
  // The first of them.
  ref?: Ref<HTMLElement>;
};

// A text with some of its words standing out: what a search found, or what a reply answers.
export const Marked = ({ text, spans, className, ref }: Props) => (
  <>
    {spans.map(({ at, length }, i) => {
      const before = i === 0 ? 0 : spans[i - 1].at + spans[i - 1].length;

      return (
        <Fragment key={at}>
          {text.slice(before, at)}
          <mark ref={i === 0 ? ref : undefined} className={className}>{text.slice(at, at + length)}</mark>
        </Fragment>
      );
    })}
    {text.slice(spans.length ? spans[spans.length - 1].at + spans[spans.length - 1].length : 0)}
  </>
);
