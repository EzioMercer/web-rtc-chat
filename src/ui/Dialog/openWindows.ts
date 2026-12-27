type OpenWindow = {
  dialog: HTMLDialogElement;
  // As its X does; nothing while it is doing something that must not be cut off.
  close: () => void;
};

let windows: OpenWindow[] = [];
const listeners = new Set<() => void>();

const change = (next: OpenWindow[]) => {
  windows = next;
  listeners.forEach(listener => listener());
};

// The windows open now (see Dialog), the top one last. While one is open, the rest of the page is out of reach: what
// must be reached anyway (a notification) is drawn inside the top one.
export const openWindows = {
  add: (added: OpenWindow) => change([...windows, added]),
  remove: (dialog: HTMLDialogElement) => change(windows.filter(open => open.dialog !== dialog)),
  top: () => windows.at(-1)?.dialog ?? null,
  // To show something else in the app (a chat, from a notification).
  closeAll: () => [...windows].reverse().forEach(({ close }) => close()),
  watch: (listener: () => void) => {
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  },
};
