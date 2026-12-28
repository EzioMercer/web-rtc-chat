// What is open over the page's first screen, in the order it was opened (an open chat, the archive, a search, selected
// messages), each closed by going back: a phone's gesture, the browser's button. The page's history has one entry for
// each. They are alike, only how deep each is stands in it, so a layer closed another way, whichever it was, takes one
// entry away, and the rest still close one by one, the last one opened first.
type Layer = { close: () => void };

type Entry = { depth?: number } | null;

const layers: Layer[] = [];

const depth = () => (window.history.state as Entry)?.depth ?? 0;

// How deep the page's own entry is: a reload keeps the history, while nothing is open any more.
let base = 0;
// A going back of our own is under way (it takes a moment).
let leaving = false;
let planned = false;

// As many entries as there are layers.
const settle = () => {
  planned = false;

  if (leaving) {
    return;
  }

  const extra = depth() - base - layers.length;

  if (extra > 0) {
    leaving = true;
    window.history.go(-extra);
  }

  for (let i = extra; i < 0; i += 1) {
    window.history.pushState({ ...window.history.state as object, depth: depth() + 1 }, '');
  }
};

// Once everything that opens and closes now did: one layer in another's place needs nothing.
const plan = () => {
  if (!planned) {
    planned = true;
    queueMicrotask(settle);
  }
};

const onPop = () => {
  if (leaving) {
    leaving = false;
    plan();

    return;
  }

  const left = depth() - base;

  if (left < 0) {
    base = depth();
  } else if (left > layers.length) {
    // Forward again: nothing opens by that.
    base = depth() - layers.length;
  }

  layers.splice(Math.max(left, 0)).reverse().forEach(({ close }) => close());
};

// Opens a layer: `close` is called when it is gone back from. Gives what closes it another way.
export const openLayer = (close: () => void): (() => void) => {
  const layer = { close };

  if (!layers.length && !planned && !leaving) {
    base = depth();
    window.addEventListener('popstate', onPop);
  }

  layers.push(layer);
  plan();

  return () => {
    const at = layers.indexOf(layer);

    if (at >= 0) {
      layers.splice(at, 1);
      plan();
    }
  };
};
