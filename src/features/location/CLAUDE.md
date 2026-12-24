# features/location

LocationBubble (one-time and live, always a drawn map; a Google Maps link: with the real map on a tap opens MapWindow,
otherwise the device's way (openInMaps): geo: on Android, OpenWithDialog on Apple devices), LocationDialog (watches the
place while open and sends the newest; with the real map, a drag chooses another place, or PlaceSearch finds one by its
address (Search or Enter only; its places nearest first, with their distances; a pick flies the map there: RealMap's
goTo); Share live location turns it into the live one, with a time or until stopped; the drawn map's hint), LocationMap
(a drawn map: made-up streets from a seed, no map pictures loaded), MapWindow (a location on the real map: one place per
person, live ones moving), MapView (RealMap, or the drawn map with a line saying why: no WebGL, offline before anything
was saved), RealMap (loaded when needed, loadRealMap: MapLibre with mapEngine's mappiece:// and mapfile:// read from the
saved map, mapStyle.json made by scripts/make-map-style.mjs with colour names that mapColors fills, a palette for each
theme, by `state.theme.look`), keepScreenOneDate, prefetch, MapDot)
