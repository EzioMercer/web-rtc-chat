import {
  type AudioCodec,
  ADTS,
  BufferTarget,
  CustomSource,
  EncodedAudioPacketSource,
  EncodedPacketSink,
  FLAC,
  FlacOutputFormat,
  Input,
  MATROSKA,
  MP3,
  MP4,
  Mp3OutputFormat,
  Mp4OutputFormat,
  OGG,
  Output,
  type OutputFormat,
  QTFF,
  WAVE,
  WavOutputFormat,
  WEBM,
  WebMOutputFormat,
} from 'mediabunny';
import type { Pieces } from '../history/types.ts';
import { PIECE_LEAD, PIECE_SECONDS, SPEECH_RATE } from './config.ts';
import { readBytes } from './readBytes.ts';
import { readSound } from './readSound.ts';
import type { SoundPiece } from './types.ts';

// The small file each kind of sound is read from: one every browser that plays the sound decodes.
const FORMATS: Partial<Record<AudioCodec, () => OutputFormat>> = {
  'aac': () => new Mp4OutputFormat(),
  'mp3': () => new Mp3OutputFormat(),
  'opus': () => new WebMOutputFormat(),
  'vorbis': () => new WebMOutputFormat(),
  'flac': () => new FlacOutputFormat(),
  'pcm-u8': () => new WavOutputFormat(),
  'pcm-s16': () => new WavOutputFormat(),
  'pcm-s24': () => new WavOutputFormat(),
  'pcm-s32': () => new WavOutputFormat(),
  'pcm-f32': () => new WavOutputFormat(),
  'ulaw': () => new WavOutputFormat(),
  'alaw': () => new WavOutputFormat(),
};

// A minute of sound is a few thousand of these: after so many the page gets a turn.
const PACKETS_AT_ONCE = 200;

const pause = () => new Promise((resolve) => {
  setTimeout(resolve);
});

// The sound of a video or sound file, to be read a minute at a time: a long film would never fit in the memory whole.
// Mediabunny takes that minute's sound out of the file, as it is, into a small file of its own, and the browser decodes
// it: so nothing here depends on which decoders a browser gives a page. Empty: it has no sound. Null: the file can't be
// opened this way.
export const openSound = async (file: Pieces): Promise<SoundPiece[] | null> => {
  const input = new Input({
    source: new CustomSource({
      getSize: () => file.size,
      read: readBytes(file),
      // Else it asks for, and remembers, a few bytes at a time: a long MP3 is read through from its start, and it would
      // take minutes.
      prefetchProfile: 'fileSystem',
    }),
    formats: [MP4, QTFF, WEBM, MATROSKA, MP3, WAVE, OGG, FLAC, ADTS],
  });

  if (!await input.canRead()) {
    return null;
  }

  const track = await input.getPrimaryAudioTrack({ filter: async sound => await sound.getCodec() !== null })
    ?? await input.getPrimaryAudioTrack();

  if (!track) {
    return [];
  }

  const codec = await track.getCodec();
  const format = codec && FORMATS[codec];
  const decoderConfig = await track.getDecoderConfig();

  if (!format || !decoderConfig) {
    return null;
  }

  const sink = new EncodedPacketSink(track);
  const seconds = await track.computeDuration();

  // From a moment before `from`: many decoders need what came before to begin well.
  const read = async (from: number, to: number) => {
    const length = Math.round((to - from) * SPEECH_RATE);
    const first = await sink.getPacket(from - PIECE_LEAD) ?? await sink.getFirstPacket();

    if (!first || first.timestamp >= to) {
      return [new Float32Array(length)];
    }

    const target = new BufferTarget();
    const output = new Output({ format: format(), target });
    const source = new EncodedAudioPacketSource(codec);

    output.addAudioTrack(source);
    await output.start();

    let count = 0;

    for await (const packet of sink.packets(first)) {
      if (packet.timestamp >= to) {
        break;
      }

      count += 1;

      if (count % PACKETS_AT_ONCE === 0) {
        await pause();
      }

      await source.add(packet.clone({ timestamp: packet.timestamp - first.timestamp }), { decoderConfig });
    }

    await output.finalize();

    // Exactly as long as asked for, so the pieces after it stay in time.
    const start = Math.round((from - first.timestamp) * SPEECH_RATE);

    return (await readSound(new Blob([target.buffer ?? new ArrayBuffer()]))).map((channel) => {
      const part = new Float32Array(length);

      part.set(channel.subarray(Math.max(0, start), start + length), Math.max(0, -start));

      return part;
    });
  };

  return Array.from({ length: Math.ceil(seconds / PIECE_SECONDS) }, (_, n) => {
    const from = n * PIECE_SECONDS;

    return { from, read: () => read(from, Math.min(seconds, from + PIECE_SECONDS)) };
  });
};
