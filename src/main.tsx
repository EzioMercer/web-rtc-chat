import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { App } from './App.tsx';
import { failureReport } from './core/failure/failureReport.ts';
import { registerWorker } from './core/worker/registerWorker.ts';
import { FormatProvider } from './hooks/FormatProvider.tsx';
import { store } from './store/store.ts';
import './styles/global.css';
import { trackWindowHeight } from './utils/trackWindowHeight.ts';

trackWindowHeight();
registerWorker();

const root = createRoot(document.getElementById('root') as HTMLElement, {
  // Not even the screen that says the app failed could be drawn: the page's own words (see index.html).
  onUncaughtError: (err) => {
    console.error(err);
    window.startFailure?.show(failureReport(err));
  },
});

// The code is here and runs: from now on the app itself says what goes wrong.
window.startFailure?.done();

root.render(
  <StrictMode>
    <Provider store={store}>
      <FormatProvider>
        <App />
      </FormatProvider>
    </Provider>
  </StrictMode>,
);
