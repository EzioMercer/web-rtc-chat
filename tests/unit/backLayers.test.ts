import { beforeEach, describe, expect, it, vi } from 'vitest';

type State = { depth?: number; other?: string } | null;

// A page's history: `go` takes effect a moment later and says `popstate`, as in a browser.
const createHistory = (first: State = null) => {
  const entries: State[] = [first];
  const listeners = new Set<() => void>();
  let at = 0;

  const travel = (by: number) => {
    setTimeout(() => {
      at = Math.min(Math.max(at + by, 0), entries.length - 1);
      listeners.forEach(listener => listener());
    }, 5);
  };

  return {
    entries: () => entries.slice(0, at + 1),
    // What a person does.
    back: () => travel(-1),
    forward: () => travel(1),
    window: {
      history: {
        get state() {
          return entries[at];
        },
        pushState: (state: State) => {
          at += 1;
          entries.splice(at, entries.length, state);
        },
        go: travel,
      },
      addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    },
  };
};

let page: ReturnType<typeof createHistory>;
let openLayer: typeof import('../../src/utils/backLayers.ts').openLayer;
let closed: string[];

const start = async (first?: State) => {
  vi.resetModules();
  page = createHistory(first);
  vi.stubGlobal('window', page.window);
  ({ openLayer } = await import('../../src/utils/backLayers.ts'));
};

const open = (name: string) => openLayer(() => closed.push(name));

const settled = () => new Promise(resolve => setTimeout(resolve, 20));

const steps = () => page.entries().length - 1;

const back = async () => {
  page.back();
  await settled();
};

describe('what going back closes', () => {
  beforeEach(async () => {
    closed = [];
    await start();
  });

  it('is the last one opened, one at a time', async () => {
    open('search');
    await settled();
    open('chat');
    await settled();
    open('find');
    await settled();
    expect(steps()).toBe(3);

    await back();
    expect(closed).toEqual(['find']);
    await back();
    await back();
    expect(closed).toEqual(['find', 'chat', 'search']);
    expect(steps()).toBe(0);
  });

  it('leaves no dead step when one is closed another way, also from under another', async () => {
    const closeSearch = open('search');

    open('chat');
    await settled();
    closeSearch();
    await settled();
    expect(steps()).toBe(1);
    expect(closed).toEqual([]);

    await back();
    expect(closed).toEqual(['chat']);
    expect(steps()).toBe(0);
  });

  it('takes no step for one opened in another\'s place, nor for one opened and closed at once', async () => {
    const closeFind = open('find');

    await settled();
    closeFind();
    open('pick');
    await settled();
    expect(steps()).toBe(1);

    open('nothing')();
    await settled();
    expect(steps()).toBe(1);

    await back();
    expect(closed).toEqual(['pick']);
  });

  it('closes several at once', async () => {
    const all = ['chat', 'find', 'pick'].map(open);

    await settled();
    all.forEach(close => close());
    await settled();
    expect(steps()).toBe(0);
    expect(closed).toEqual([]);
  });

  it('stays right when one opens while the page still goes back', async () => {
    const close = open('search');

    await settled();
    close();
    await Promise.resolve();
    open('chat');
    await settled();
    expect(steps()).toBe(1);

    await back();
    expect(closed).toEqual(['chat']);
  });

  it('opens nothing by going forward, and goes on from there', async () => {
    open('chat');
    await settled();
    await back();
    page.forward();
    await settled();
    expect(closed).toEqual(['chat']);

    open('search');
    await settled();
    await back();
    expect(closed).toEqual(['chat', 'search']);
  });

  it('starts from where a reload left the history, keeping what else stands in it', async () => {
    await start({ depth: 2, other: 'kept' });
    open('chat');
    await settled();
    expect(page.entries().at(-1)).toEqual({ depth: 3, other: 'kept' });

    await back();
    expect(closed).toEqual(['chat']);
  });
});
