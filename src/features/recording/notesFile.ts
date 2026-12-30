import { onDemand } from '../../core/loading/onDemand.ts';

// Voice and round video messages (notes.ts), which a start doesn't need: loaded once a chat shows one.
export const notesFile = onDemand(() => import('./notes.ts'));
