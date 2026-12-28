import {
  type AudioCodec,
  BlobSource,
  canEncodeAudio,
  Conversion,
  type ConversionAudioOptions,
  Input,
  type InputAudioTrack,
  MATROSKA,
  MP4,
  Mp4OutputFormat,
  Output,
  QTFF,
  Quality,
  StreamTarget,
  WEBM,
} from 'mediabunny';
import { SMALLER_SOUND_RATE, SMALLER_VIDEO_SAMPLE } from '../config.ts';
import type { VideoFacts, VideoPlan } from './types.ts';

// Where the new file's bytes go, each time from `position` on: from its start to its end, but for a few at the very
// start, written again at the end (Safari can't play a file made of parts, which would need no way back).
type Write = (bytes: Uint8Array, position: number) => Promise<void>;

// Sounds every browser plays in an MP4: they go over as they are.
const KEPT_SOUNDS = new Set<AudioCodec | null>(['aac', 'mp3']);

// How its sound goes: as it is, or else as AAC, or as Opus where the browser can't make AAC.
const soundOf = async (sound: InputAudioTrack): Promise<ConversionAudioOptions> => {
  if (KEPT_SOUNDS.has(await sound.getCodec())) {
    return {};
  }

  const quality = new Quality({ bitrate: SMALLER_SOUND_RATE });
  const makesAac = await canEncodeAudio('aac', { quality });

  return { codec: makesAac ? 'aac' : 'opus', quality };
};

// A video file, read and made smaller with Mediabunny: only this file knows that library, which opens and packs video
// files. The pictures themselves are read and made by the browser. Null when it isn't a video it can read.
export const openVideo = async (file: Blob) => {
  const input = new Input({ source: new BlobSource(file), formats: [MP4, QTFF, WEBM, MATROSKA] });

  if (!await input.canRead()) {
    return null;
  }

  const video = await input.getPrimaryVideoTrack();

  if (!video) {
    return null;
  }

  // Some phones write a second sound only they can play beside the usual one: then the usual one goes.
  const sound = await input.getPrimaryAudioTrack({ filter: async track => await track.getCodec() !== null })
    ?? await input.getPrimaryAudioTrack();
  const { averagePacketRate } = await video.computePacketStats(SMALLER_VIDEO_SAMPLE);
  const facts: VideoFacts = {
    frame: { width: await video.getDisplayWidth(), height: await video.getDisplayHeight() },
    seconds: await input.computeDuration(),
    fps: averagePacketRate,
  };

  // Their names are the camera's own.
  [video, sound].forEach((track) => {
    if (track) {
      track.getName = async () => null;
    }
  });

  return {
    facts,
    // Ready to be made smaller; null when this browser can't: it can't read these pictures, or make new ones, or its
    // sound would be lost. Nothing the camera wrote beside them (the place, the time) goes into the new file.
    prepare: async ({ frame, rate, fps }: VideoPlan, write: Write) => {
      const output = new Output({
        format: new Mp4OutputFormat({ fastStart: false }),
        target: new StreamTarget(new WritableStream({ write: ({ data, position }) => write(data, position) })),
      });
      const conversion = await Conversion.init({
        input,
        output,
        video: track => (track === video
          ? { ...frame, fit: 'fill', codec: 'avc', quality: new Quality({ bitrate: rate }), frameRate: fps }
          : { discard: true }),
        audio: track => (track === sound ? soundOf(track) : { discard: true }),
        tags: () => ({}),
        showWarnings: false,
      });
      const { utilizedTracks } = conversion;

      return utilizedTracks.includes(video) && (!sound || utilizedTracks.includes(sound))
        ? (onProgress: (part: number) => void) => {
            conversion.onProgress = onProgress;

            return conversion.execute();
          }
        : null;
    },
  };
};
