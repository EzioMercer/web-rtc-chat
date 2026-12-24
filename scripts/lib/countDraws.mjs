// In the page, before React starts: counts the components React runs, the way its DevTools do. A part whose component
// ran again although nothing it shows changed is work for nothing.
const hook = () => {
  // Kinds of React's nodes that run a function of ours (function, class, forwardRef, memo), and the mark of one that
  // ran.
  const KINDS = [0, 1, 11, 14, 15];
  const RAN = 1;
  let count = 0;

  const drawnNew = (node) => {
    count += KINDS.includes(node.tag) ? 1 : 0;

    for (let child = node.child; child; child = child.sibling) {
      drawnNew(child);
    }
  };

  // Only where something changed: the parts below a node that kept its children weren't looked at.
  const drawnAgain = (node, before) => {
    count += KINDS.includes(node.tag) && (node.flags & RAN) ? 1 : 0;

    if (node.child === before.child) {
      return;
    }

    const kept = new Set();

    for (let child = before.child; child; child = child.sibling) {
      kept.add(child);
    }

    for (let child = node.child; child; child = child.sibling) {
      if (kept.has(child)) {
        continue;
      }

      if (child.alternate) {
        drawnAgain(child, child.alternate);
      } else {
        drawnNew(child);
      }
    }
  };

  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    supportsFiber: true,
    renderers: new Map(),
    inject: () => 1,
    onCommitFiberUnmount: () => undefined,
    onPostCommitFiberRoot: () => undefined,
    onScheduleFiberRoot: () => undefined,
    onCommitFiberRoot: (_id, { current }) => {
      if (current.alternate) {
        drawnAgain(current, current.alternate);
      } else {
        drawnNew(current);
      }
    },
  };

  window.takeDraws = () => {
    const drawn = count;

    count = 0;

    return drawn;
  };
};

// For openApp's `ready`.
export const countDraws = context => context.addInitScript(hook);

const settled = page => page.evaluate(() => new Promise((resolve) => {
  requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 200)));
}));

// How many components ran because of `act`.
export const drawsOf = async (page, act) => {
  await settled(page);
  await page.evaluate(() => window.takeDraws());
  await act();
  await settled(page);

  return page.evaluate(() => window.takeDraws());
};
