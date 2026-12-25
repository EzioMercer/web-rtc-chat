import { MAX_PICTURE_CHARS, PICTURE_QUALITIES, PICTURE_SIZE } from './config.ts';
import { AppError } from '../i18n/AppError.ts';
import { drawSquare } from '../media/drawSquare.ts';
import { withImage } from '../media/withImage.ts';

const NOT_A_PICTURE = 'errors.notPicture' as const;

const toDataUrl = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();

  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(new AppError(NOT_A_PICTURE));
  reader.readAsDataURL(blob);
});

// Turns a chosen image file into our picture: the middle square, PICTURE_SIZE pixels, as a JPEG data URL.
export const makePicture = async (file: Blob): Promise<string> => {
  const canvas = await withImage(file, (image, frame) => drawSquare(image, frame, PICTURE_SIZE)).catch(() => {
    throw new AppError(NOT_A_PICTURE);
  });

  for (const quality of PICTURE_QUALITIES) {
    const picture = await toDataUrl(await canvas.convertToBlob({ type: 'image/jpeg', quality }));

    if (picture.length <= MAX_PICTURE_CHARS) {
      return picture;
    }
  }

  throw new AppError('errors.pictureTooDetailed');
};
