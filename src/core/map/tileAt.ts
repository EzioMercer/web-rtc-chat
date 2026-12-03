// The map piece at `zoom` that holds a place: the map's own grid, where each level splits every piece in four.
export const tileAt = (lat: number, lng: number, zoom: number): { x: number; y: number } => {
  const count = 2 ** zoom;
  const rad = Math.max(-85.0511, Math.min(85.0511, lat)) * Math.PI / 180;
  const x = Math.floor((lng + 180) / 360 * count);
  const y = Math.floor((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2 * count);

  return { x: ((x % count) + count) % count, y: Math.max(0, Math.min(count - 1, y)) };
};
