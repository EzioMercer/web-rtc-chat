import { type FileMessage, FileStatus } from '../../../core/chat/types.ts';
import { Preview, previewOf } from '../../chat/previewOf.ts';
import { useFileUrl } from '../../chat/FileBubble/useFileUrl.ts';
import { VideoNoteBubble } from '../../recording/VideoNoteBubble/VideoNoteBubble.tsx';
import { VoiceBubble } from '../../recording/VoiceBubble/VoiceBubble.tsx';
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
      {previewOf(file) === Preview.VideoNote
        ? <VideoNoteBubble chat={line.chat} file={file} />
        : <VoiceBubble chat={line.chat} file={file} room={null} />}
    </ShelfLine>
  );
};
