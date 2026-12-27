import { MAX_PICTURE_CHARS, PICTURE_QUALITIES, PICTURE_SIZE } from './config.ts';
import { AppError } from '../i18n/AppError.ts';
import { scaleDown } from '../media/scaleDown.ts';

const NOT_A_PICTURE = 'errors.notPicture' as const;

const toDataUrl = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();

  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(new AppError(NOT_A_PICTURE));
  reader.readAsDataURL(blob);
});

// Turns a chosen image file into our picture: the middle square, PICTURE_SIZE pixels, as a JPEG data URL. Loaded
// through an <img>, so a phone photo's rotation (EXIF) is applied.
export const makePicture = async (file: Blob): Promise<string> => {
  const url = URL.createObjectURL(file);
  const image = new Image();

  try {
    image.src = url;
    await image.decode().catch(() => {
      throw new AppError(NOT_A_PICTURE);
    });

    const side = Math.min(image.naturalWidth, image.naturalHeight);

    if (!side) {
      throw new AppError(NOT_A_PICTURE);
    }

    const canvas = scaleDown(
      image,
      {
        x: (image.naturalWidth - side) / 2,
        y: (image.naturalHeight - side) / 2,
        width: side,
        height: side,
      },
      { width: Math.min(side, PICTURE_SIZE), height: Math.min(side, PICTURE_SIZE) },
    );
    const context = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D;

    // JPEG has no transparency: a see-through PNG gets a white background, not a black one.
    context.globalCompositeOperation = 'destination-over';
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);

    for (const quality of PICTURE_QUALITIES) {
      const picture = await toDataUrl(await canvas.convertToBlob({ type: 'image/jpeg', quality }));

      if (picture.length <= MAX_PICTURE_CHARS) {
        return picture;
      }
    }

    throw new AppError('errors.pictureTooDetailed');
  } finally {
    URL.revokeObjectURL(url);
  }
};
