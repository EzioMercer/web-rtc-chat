import { onDemand } from '../../core/loading/onDemand.ts';

// The player for video and sound files (parts.ts), which a start doesn't need: loaded once a chat shows one or one is
// opened in its tab.
export const playerFile = onDemand(() => import('./parts.ts'));
