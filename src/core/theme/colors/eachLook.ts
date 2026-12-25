import { Look } from '../types.ts';

// Something for each theme, by the theme.
export const eachLook = <Value>(make: (look: Look) => Value) => (
  Object.fromEntries(Object.values(Look).map(look => [look, make(look)])) as Record<Look, Value>
);
