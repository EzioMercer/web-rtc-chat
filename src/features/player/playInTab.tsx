import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { dressWindow } from '../../core/floating/dressWindow.ts';
import { FormatProvider } from '../../hooks/FormatProvider.tsx';
import { PageContext } from '../../hooks/PageContext.ts';
import type { NoteRef } from '../../store/speech/types.ts';
import { store } from '../../store/store.ts';
import { nextPage } from './nextPage.ts';
import { PlayerPage } from './PlayerPage/PlayerPage.tsx';

type Played = { name: string; url: string; sound: boolean; note: NoteRef };

// Draws the player in a tab this page has opened, as long as the tab shows that page; reloaded, it is drawn again.
const draw = (tab: Window, played: Played) => {
  const page = tab.document;
  const place = page.createElement('div');
  const viewport = page.createElement('meta');

  dressWindow(tab);
  viewport.name = 'viewport';
  viewport.content = 'width=device-width, viewport-fit=cover';
  page.head.append(viewport);
  page.title = played.name;
  page.body.append(place);

  const root = createRoot(place);

  root.render(
    <Provider store={store}>
      <FormatProvider>
        <PageContext value={page}>
          <PlayerPage {...played} />
        </PageContext>
      </FormatProvider>
    </Provider>,
  );
  tab.addEventListener('pagehide', () => {
    root.unmount();
    nextPage(tab, page).then(next => next && draw(tab, played)).catch(() => undefined);
  });
};

// Plays a video or sound in an empty tab this page has opened, with the app's own player: a tab sent to the file itself
// goes by the name of its type, and some download what a player plays well (Firefox a WAV). One read as it is played
// (see giveAddress) gets its pieces only in a page the service worker has: at its own address, where the worker gives
// an empty one.
export const playInTab = async (tab: Window, played: Played) => {
  const page = tab.document;

  if (!played.url.startsWith('blob:')) {
    tab.location.href = played.url;

    if (!await nextPage(tab, page)) {
      return;
    }
  }

  draw(tab, played);
};
