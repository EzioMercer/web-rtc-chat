import type { Begun } from '../../../core/speech/types.ts';

// The texts of videos and sound files being written out, by message (see noteKey): what stops each. Such a text takes
// minutes: what there is of it stays when its captions are turned off, to go on from there (`begun`), as long as the
// page is open.
export const filmWritings = {
  controls: new Map<string, AbortController>(),
  begun: new Map<string, Begun>(),
};
