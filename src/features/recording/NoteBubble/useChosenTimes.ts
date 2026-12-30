import { type RefObject, useEffect, useEffectEvent, useState } from 'react';
import { timeOf } from '../../../core/speech/timeOf.ts';
import type { Speech, TimeRange } from '../../../core/speech/types.ts';
import { scrollParent } from '../../../utils/scrollParent.ts';
import { selectedWords } from '../../chat/selectedWords.ts';

// The words are chosen when nothing changed for this long and nothing is pressed (ms): a phone's handles don't say when
// they are let go of.
const CHOSEN_MS = 300;

const NONE: TimeRange[] = [];

const same = (a: TimeRange[], b: TimeRange[]) => a.length === b.length
  && a.every(({ from, to }, i) => from === b[i].from && to === b[i].to);

const touches = (selection: Selection, element: HTMLElement) => !selection.isCollapsed
  && Array.from({ length: selection.rangeCount }, (_, i) => selection.getRangeAt(i))
    .some(range => range.intersectsNode(element));

// When the words selected in what is said (in `ref`'s element) are said, following the selection; none while it reaches
// into another message's words. `onChoose`: they are chosen, the first of them said at that moment (ms); null: none are
// any more.
export const useChosenTimes = (
  ref: RefObject<HTMLElement | null>,
  speech: Speech | undefined,
  onChoose: (ms: number | null) => void,
): TimeRange[] => {
  const [times, setTimes] = useState(NONE);
  const choose = useEffectEvent(onChoose);

  useEffect(() => {
    if (!speech) {
      return undefined;
    }

    let timer = 0;
    let down = false;
    let first: number | null = null;
    let told: number | null = null;

    const settle = () => {
      if (!down && first !== told) {
        told = first;
        choose(first);
      }
    };

    const wait = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(settle, CHOSEN_MS);
    };

    const look = () => {
      const element = ref.current;
      const selection = document.getSelection();
      const list = element && selection && touches(selection, element) ? scrollParent(element) : null;
      const words = list instanceof HTMLElement ? selectedWords(list, selection) : null;
      const next = words && element?.contains(words.text)
        ? words.spans.flatMap(span => timeOf(speech, span) ?? [])
        : NONE;

      setTimes(now => (same(now, next) ? now : next));

      if (first !== (next[0]?.from ?? null)) {
        first = next[0]?.from ?? null;
        wait();
      }
    };

    const press = () => {
      down = true;
    };

    const release = () => {
      down = false;
      wait();
    };

    document.addEventListener('selectionchange', look);
    document.addEventListener('pointerdown', press, true);
    document.addEventListener('pointerup', release, true);
    document.addEventListener('pointercancel', release, true);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('selectionchange', look);
      document.removeEventListener('pointerdown', press, true);
      document.removeEventListener('pointerup', release, true);
      document.removeEventListener('pointercancel', release, true);
    };
  }, [ref, speech]);

  return speech ? times : NONE;
};
