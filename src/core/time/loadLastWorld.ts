import { ValueName } from '../storage/engineTypes.ts';
import { readValue } from '../storage/readValue.ts';
import { noteLastWorld } from './noteLastWorld.ts';

// Reads the latest world time an earlier page load knew (see saveLastWorld), once the identity is unlocked. Anything
// missing or unreadable means none.
export const loadLastWorld = async () => {
  try {
    const saved = await readValue<{ lastWorld?: unknown }>(ValueName.Clock);

    if (typeof saved?.lastWorld === 'number') {
      noteLastWorld(saved.lastWorld);
    }
  } catch (err) {
    // Nothing known: times stamped before the first check are boxed by the messages around them only.
    console.warn('Time not read', err);
  }
};
