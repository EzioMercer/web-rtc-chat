import { data } from './data.ts';
import type { ValueName } from './engineTypes.ts';

// The value saved under `name`, or null when there is none. Throws when it can't be read.
export const readValue = async <T>(name: ValueName): Promise<T | null> => {
  const text = await data.value(name);

  return text === null ? null : JSON.parse(text) as T;
};
