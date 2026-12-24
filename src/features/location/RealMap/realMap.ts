import { onDemand } from '../../../core/loading/onDemand.ts';

// The real map's file (MapLibre is big, so it isn't in the app's first download, and the worker keeps it only while the
// real map is on).
export const realMap = onDemand(() => import('./RealMap.tsx'));
