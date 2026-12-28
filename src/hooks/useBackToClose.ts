import { useEffect, useEffectEvent } from 'react';
import { openLayer } from '../utils/backLayers.ts';

// While `open`, the phone's back gesture (or browser back) closes this, and what is under it stays (see backLayers).
export const useBackToClose = (open: boolean, onBack: () => void) => {
  const close = useEffectEvent(onBack);

  useEffect(() => (open ? openLayer(() => close()) : undefined), [open]);
};
