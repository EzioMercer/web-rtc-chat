// The photo worker (see smallerPhoto): makes one photo smaller away from the page.
import { answerPage } from '../../worker/answerPage.ts';
import { makeSmallerPhoto } from './makeSmallerPhoto.ts';

answerPage((file: Blob) => makeSmallerPhoto(file));
