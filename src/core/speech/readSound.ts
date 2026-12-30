import { AppError } from '../i18n/AppError.ts';
import { SPEECH_RATE } from './config.ts';

// A recording's sound as the engine hears it, SPEECH_RATE samples a second, each channel on its own (the worker puts
// them together). The browser decodes it away from the page, whole.
export const readSound = async (file: Blob): Promise<Float32Array<ArrayBuffer>[]> => {
  const context = new OfflineAudioContext(1, 1, SPEECH_RATE);
  let sound: AudioBuffer;

  try {
    sound = await context.decodeAudioData(await file.arrayBuffer());
  } catch (err) {
    console.warn('The sound could not be read', err);

    throw new AppError('speech.noSound');
  }

  return Array.from({ length: sound.numberOfChannels }, (_, n) => {
    const channel = new Float32Array(sound.length);

    sound.copyFromChannel(channel, n);

    return channel;
  });
};
