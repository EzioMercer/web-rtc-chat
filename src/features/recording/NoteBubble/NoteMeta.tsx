import { type FileMessage, FileStatus, MessageAuthor } from '../../../core/chat/types.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useRestoringText } from '../../../hooks/useRestoringText.ts';
import { useT } from '../../../hooks/useT.ts';
import { fileErrorText } from '../../chat/fileErrorText.ts';
import styles from './NoteBubble.module.css';

type Props = {
  chat: string;
  file: FileMessage;
  // Where it is, or how long it is (ms).
  time: number;
};

// Under a voice or round video message: how far it got on its way, then its time.
export const NoteMeta = ({ chat, file, time }: Props) => {
  const t = useT();
  const format = useFormat();
  const restoring = useRestoringText(chat, file.id);
  const { status, transferred, size, from, error } = file;

  if (restoring !== null) {
    return restoring;
  }

  if (file.queued) {
    return `◷ ${t('file.turn')}`;
  }

  if (status === FileStatus.Transferring) {
    const percent = size ? Math.round((transferred / size) * 100) : 100;

    return t(from === MessageAuthor.Me ? 'file.sending' : 'file.receiving', { percent });
  }

  if (status === FileStatus.Failed) {
    return <span className={styles.failed}>{fileErrorText(t, error)}</span>;
  }

  if (status === FileStatus.Waiting) {
    return file.tried ? `↻ ${t('file.again')}` : `◷ ${t('file.waiting')}`;
  }

  return format.duration(time);
};
