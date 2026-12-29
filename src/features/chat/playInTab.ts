// Plays a video or sound in an empty tab this page has opened, in a player of the page's own: a tab sent to the file
// goes by its type, and some download what a player plays well (Firefox a WAV).
export const playInTab = (tab: Window, { name, url, sound }: { name: string; url: string; sound: boolean }) => {
  const { document } = tab;
  const viewport = document.createElement('meta');
  const player = document.createElement(sound ? 'audio' : 'video');

  viewport.name = 'viewport';
  viewport.content = 'width=device-width';
  document.head.append(viewport);
  document.title = name;

  // Dark around a film, as in the browsers' own tabs, with no colour named.
  document.documentElement.style.colorScheme = 'dark';
  Object.assign(document.body.style, { display: 'grid', placeItems: 'center', height: '100dvh', margin: '0' });
  Object.assign(player.style, { maxWidth: '100%', maxHeight: '100dvh' });

  player.controls = true;
  player.autoplay = true;
  player.setAttribute('aria-label', name);
  player.src = url;
  document.body.append(player);
};
