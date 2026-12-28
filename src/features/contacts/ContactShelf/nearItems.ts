import { SHELF_KEPT } from './config.ts';

// Being listened to or watched: it would stop if it were let go of.
const plays = (item: Element) => [...item.querySelectorAll<HTMLMediaElement>('audio, video')].some(one => !one.paused);

// The ids of the first and last messages of a drawn list that are near what shows of it in `box`, which scrolls it
// (see SHELF_KEPT): those before and after them can be let go of.
export const nearItems = (list: Element, box: Element) => {
  const { top, bottom } = box.getBoundingClientRect();
  const items = [...list.querySelectorAll<HTMLElement>('[data-item]')];

  return {
    first: items.find(item => item.getBoundingClientRect().bottom > top - SHELF_KEPT || plays(item))?.dataset.item,
    last: items.findLast(item => item.getBoundingClientRect().top < bottom + SHELF_KEPT || plays(item))?.dataset.item,
  };
};
