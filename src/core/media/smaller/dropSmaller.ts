import { makings } from './makings.ts';
import { previews } from './previews.ts';

// A chosen file that isn't sent after all, or as it is: its smaller copy isn't needed.
export const dropSmaller = (file: File) => {
  makings.get(file)?.stop();
  previews.delete(file);
};
