import { type FileMessage, FileStatus } from '../../../core/chat/types.ts';
import { useFileUrl } from '../../chat/FileBubble/useFileUrl.ts';
import { NoteFile } from '../../recording/NoteFile/NoteFile.tsx';
import { ShelfLine } from './ShelfLine.tsx';
import type { LineProps } from './types.ts';

type Props = LineProps & {
  file: FileMessage;
};

// A voice or round video message on the list, played there as in the chat.
export const VoiceLine = ({ file: message, ...line }: Props) => {
  const { ref, url, error } = useFileUrl(line.chat, message, true);
  const file: FileMessage = error === null
    ? { ...message, url }
    : { ...message, url: null, status: FileStatus.Failed, error };

  return (
    <ShelfLine {...line} message={file} ref={ref}>
      <NoteFile chat={line.chat} file={file} soundOnly />
    </ShelfLine>
  );
};
