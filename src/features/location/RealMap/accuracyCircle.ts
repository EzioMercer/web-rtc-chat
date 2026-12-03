// A circle of `meters` around a place, as a GeoJSON ring of points (the map draws it as a shape).
export const accuracyCircle = (lat: number, lng: number, meters: number): [number, number][] => {
  const STEPS = 64;
  const EARTH_M = 6_371_000;
  const dLat = (meters / EARTH_M) * (180 / Math.PI);
  const dLng = dLat / Math.max(0.01, Math.cos(lat * Math.PI / 180));

  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const angle = (i / STEPS) * 2 * Math.PI;

    return [lng + dLng * Math.cos(angle), lat + dLat * Math.sin(angle)];
  });
};
