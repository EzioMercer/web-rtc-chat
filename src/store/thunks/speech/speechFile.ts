import { onDemand } from '../../../core/loading/onDemand.ts';

// What is done about the texts of voice messages (speech.ts), which a start needs only once they are used.
export const speechFile = onDemand(() => import('./speech.ts'));
