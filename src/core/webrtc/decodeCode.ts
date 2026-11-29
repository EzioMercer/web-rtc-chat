import { unzipText } from '../compression/unzipText.ts';
import { AppError } from '../i18n/AppError.ts';

// Unpacks a code made by `encodeCode`. Throws for anything else.
export const decodeCode = async (code: string): Promise<RTCSessionDescriptionInit> => {
  let desc: unknown;

  try {
    desc = JSON.parse(await unzipText(code));
  } catch {
    throw new AppError('manual.invalidCode');
  }

  const { type, sdp } = (desc ?? {}) as Partial<RTCSessionDescriptionInit>;

  if ((type !== 'offer' && type !== 'answer') || typeof sdp !== 'string') {
    throw new AppError('manual.invalidCode');
  }

  return { type, sdp };
};
