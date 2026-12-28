// The video worker (see previewSmaller, smallerVideo): looks at one video, or makes it smaller, away from the page.
import type { Frame } from '../../chat/types.ts';
import { answerPage } from '../../worker/answerPage.ts';
import { lookAtVideo } from './lookAtVideo.ts';
import { makeSmallerVideo } from './makeSmallerVideo.ts';
import type { Preview, VideoQuestion, VideoTold } from './types.ts';

answerPage<VideoQuestion, Preview | Frame, VideoTold>(({ file, make }, tell) => (
  make ? makeSmallerVideo(file, tell) : lookAtVideo(file)
));
