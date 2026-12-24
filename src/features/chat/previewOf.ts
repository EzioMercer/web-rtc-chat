import { type FileMessage, NoteType } from '../../core/chat/types.ts';

// How a file shows itself in its bubble.
export enum Preview {
  Picture,
  Video,
  Audio,
  Voice,
  VideoNote,
}

// What a file message shows besides its name and size, by its type; null: nothing (a zip, a PDF), so its content isn't
// read until it is opened.
export const previewOf = ({ mime, note }: Pick<FileMessage, 'mime' | 'note'>): Preview | null => {
  if (note) {
    return note.type === NoteType.Voice ? Preview.Voice : Preview.VideoNote;
  }

  const kinds: [string, Preview][] = [
    ['image/', Preview.Picture],
    ['video/', Preview.Video],
    ['audio/', Preview.Audio],
  ];

  return kinds.find(([start]) => mime.startsWith(start))?.[1] ?? null;
};
