// Kept free around the menu's anchor, and between the menu and the edges of the window (px).
const GAP = 4;
const EDGE = 8;

type Box = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>;

type Place = {
  // What the menu belongs to.
  anchor: Box;
  // Where it was pressed, if the menu should stay clear of that too.
  at: { x: number; y: number } | null;
  // The menu, drawn in full.
  size: { width: number; height: number };
  // What can be seen of the page: less than the window with a phone's keyboard open.
  view: Box;
  // Its right edge on the anchor's right edge, rather than left on left.
  toRight: boolean;
};

// Where a menu goes: under its anchor, else above it. An anchor so tall that neither has room for it (a long message)
// leaves it under or above the finger, never under it: a second tap meant for the message would choose something.
// Where nothing has room it takes the most there is, and scrolls.
export const placeMenu = ({ anchor, at, size, view, toRight }: Place) => {
  const under = (y: number) => ({ y, room: view.bottom - EDGE - y, up: false });

  const above = (y: number) => ({ y, room: y - view.top - EDGE, up: true });

  const places = [
    under(anchor.bottom + GAP),
    above(anchor.top - GAP),
    ...(at ? [under(at.y + 3 * GAP), above(at.y - 3 * GAP)] : []),
  ].filter(({ y }) => y >= view.top && y <= view.bottom);

  const place = places.find(({ room }) => room >= size.height)
    ?? places.reduce<(typeof places)[number] | null>((best, one) => (best && best.room >= one.room ? best : one), null)
    ?? under(view.top + EDGE);
  const height = Math.min(size.height, place.room);
  const left = toRight ? anchor.right - size.width : anchor.left;

  return {
    left: Math.max(view.left + EDGE, Math.min(left, view.right - EDGE - size.width)),
    top: place.up ? place.y - height : place.y,
    height: place.room,
  };
};
