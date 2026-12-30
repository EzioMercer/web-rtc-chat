import { type FileMessage, NoteType } from '../../../core/chat/types.ts';
import type { TimeRange } from '../../../core/speech/types.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { Hidden } from '../../../ui/Hidden/Hidden.tsx';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { Later } from '../../../ui/Later/Later.tsx';
import { notesFile } from '../../recording/notesFile.ts';
import styles from './QuoteTime.module.css';

type Props = {
  chat: string;
  // The voice or round video message.
  file: FileMessage;
  range: TimeRange;
};

// Which part of a sound a reply answers: a microphone, or the round video's own small picture, and from when to when.
export const QuoteTime = ({ chat, file, range }: Props) => {
  const t = useT();
  const format = useFormat();
  const isVideo = file.note?.type === NoteType.Video;
  const from = format.duration(range.from);
  const to = format.duration(range.to);
  const icon = <Icon name={isVideo ? 'video' : 'mic'} size={14} />;

  return (
    <span className={styles.time}>
      {isVideo
        ? <Later file={notesFile} wait={icon}>{({ NoteThumb }) => <NoteThumb chat={chat} file={file} />}</Later>
        : icon}
      <Hidden>{t(isVideo ? 'quote.video' : 'quote.voice')}</Hidden>
      <bdi dir="ltr">{from === to ? from : `${from}–${to}`}</bdi>
    </span>
  );
};
