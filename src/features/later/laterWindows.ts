import { onDemand } from '../../core/loading/onDemand.ts';

// The windows a start doesn't need (windows.ts): shown through LaterWindow, loaded as soon as the app rests (see
// App.tsx), so they are there by the time one is opened.
export const laterWindows = onDemand(() => import('./windows.ts'));
