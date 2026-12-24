import { onDemand } from '../../../core/loading/onDemand.ts';

// The Profile info window's file (the phone number's checks and the flags are big, so they are in none of the app's
// others). Settings loads it as soon as it opens, so the window is there by the time it is tapped.
export const profileWindow = onDemand(() => import('./ProfileDialog.tsx'));
