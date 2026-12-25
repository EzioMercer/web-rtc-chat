// The small pictures' worker (see makeThumb): reads one picture, however big, away from the page.
import { answerPage } from '../../worker/answerPage.ts';
import { drawThumb } from './drawThumb.ts';

answerPage(async (file: Blob) => {
  const picture = await createImageBitmap(file, { imageOrientation: 'from-image' });

  try {
    return await drawThumb(picture, picture);
  } finally {
    picture.close();
  }
});
