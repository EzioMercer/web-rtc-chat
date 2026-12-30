import { useEffect, useState } from 'react';

// Whether something has been so for a while (`ms`): what passes at once isn't said.
export const useLasting = (now: boolean, ms: number) => {
  const [lasting, setLasting] = useState(false);

  if (!now && lasting) {
    setLasting(false);
  }

  useEffect(() => {
    const timer = now ? window.setTimeout(() => setLasting(true), ms) : 0;

    return () => window.clearTimeout(timer);
  }, [now, ms]);

  return now && lasting;
};
