import { useEffect, useRef, useState } from 'react';
import { AWAKE_MS } from './config.ts';

// Whether the buttons over a video show although it plays: for a while after `wake` (the mouse moved, a key), until
// `sleep` (the mouse left, a tap put them away).
export const useAwake = () => {
  const [awake, setAwake] = useState(false);
  const timer = useRef(0);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const sleep = () => {
    window.clearTimeout(timer.current);
    setAwake(false);
  };

  const wake = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setAwake(false), AWAKE_MS);
    setAwake(true);
  };

  return { awake, wake, sleep };
};
