import { letters } from '../../utils/letters.ts';
import { FILE_NAME_SHOWN, FILE_NAME_TAIL } from './config.ts';

// A file name as shown: a very long one is cut in the middle, so its start and its end (with the extension) stay,
// and no letter or emoji is cut in two. The whole name is kept for the file itself (its title, a download).
export const shortFileName = (name: string): string => {
  if (name.length <= FILE_NAME_SHOWN) {
    return name;
  }

  const all = letters(name);

  return all.length <= FILE_NAME_SHOWN
    ? name
    : `${all.slice(0, FILE_NAME_SHOWN - FILE_NAME_TAIL - 1).join('')}…${all.slice(-FILE_NAME_TAIL).join('')}`;
};
