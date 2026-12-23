import { type MouseEvent, useState } from 'react';
import { useFileUrl } from '../../../hooks/useFileUrl.ts';
import { type FileMessage, NoteType, FileStatus } from '../../../core/chat/types.ts';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { Picture } from '../../../ui/Picture/Picture.tsx';
import { VideoNoteBubble } from '../../recording/VideoNoteBubble/VideoNoteBubble.tsx';
import { VoiceBubble } from '../../recording/VoiceBubble/VoiceBubble.tsx';
import styles from './FileBubble.module.css';
import { useT } from '../../../hooks/useT.ts';
import { fileErrorText } from '../fileErrorText.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { openFile } from '../openFile.ts';
import { shortFileName } from '../shortFileName.ts';
import { ShowMore } from '../ShowMore/ShowMore.tsx';

type Props = {
  chat: string;
  file: FileMessage;
};

// Playing a video or audio stays there: the bubble's own tap opens its menu (see MessageList).
const keepTap = (e: MouseEvent) => e.stopPropagation();

// Voice and video messages have their own player; files get an inline preview for images, video and audio. Tapping
// the file (its icon, name or picture) opens it (see openFile); the rest of the bubble opens its menu, which can also
// download it. A very long name is cut in the middle, with Show more under it for the whole name (not kept, like a
// long text's). A saved file is opened from storage once it comes into view (see useFileUrl).
export const FileBubble = ({ chat, file: message }: Props) => {
  const t = useT();
  const format = useFormat();
  const { ref, url: openedUrl, error: openError } = useFileUrl(chat, message);
  const [wholeName, setWholeName] = useState(false);
  const file: FileMessage = openError !== null
    ? { ...message, url: null, status: FileStatus.Failed, error: openError }
    : { ...message, url: openedUrl };
  const { name, size, mime, url, transferred, status, from, error, note, packed } = file;
  // `transferred` counts what travels: the zipped bytes when it was sent zipped.
  const total = packed ?? size;
  const percent = total ? Math.round((transferred / total) * 100) : 100;

  // Marked as handled: the bubble then closes its menu, if open, instead of opening it.
  const open = (e: MouseEvent) => {
    e.preventDefault();
    openFile(chat, message);
  };

  const preview = () => {
    if (!url) {
      return null;
    }

    if (mime.startsWith('image/')) {
      return (
        <button className={styles.picture} type="button" tabIndex={-1} aria-hidden="true" onClick={open}>
          <Picture className={styles.media} source={url} type={mime} />
        </button>
      );
    }

    if (mime.startsWith('video/')) {
      return <video className={styles.media} src={url} aria-label={name} controls playsInline onClick={keepTap} />;
    }

    if (mime.startsWith('audio/')) {
      return <audio className={styles.audio} src={url} aria-label={name} controls onClick={keepTap} />;
    }

    return null;
  };

  if (note?.type === NoteType.Voice) {
    return <div ref={ref}><VoiceBubble file={file} /></div>;
  }

  if (note?.type === NoteType.Video) {
    return <div ref={ref}><VideoNoteBubble file={file} /></div>;
  }

  const shownName = wholeName ? name : shortFileName(name);
  const label = (
    <>
      <Icon name="file" size={22} />
      <span className={styles.name} title={name} dir="auto">{shownName}</span>
    </>
  );

  return (
    <div ref={ref} className={styles.file}>
      {preview()}
      <div className={styles.info}>
        {url
          ? <button className={styles.open} type="button" onClick={open}>{label}</button>
          : <span className={styles.open}>{label}</span>}
        {shownName !== name && (
          <span className={styles.more}>
            <ShowMore onShow={() => setWholeName(true)} />
          </span>
        )}
        <span className={styles.meta}>
          {status === FileStatus.Transferring
            && `${t(from === 'me' ? 'file.sending' : 'file.receiving', { percent })} · `}
          {status === FileStatus.Waiting && `${t(file.tried ? 'file.again' : 'file.waiting')} · `}
          {status === FileStatus.Failed && (
            <span className={styles.failed}>
              {fileErrorText(t, error)}
              {' '}
              ·
              {' '}
            </span>
          )}
          {format.bytes(size)}
          {packed !== undefined && status !== FileStatus.Waiting
            && ` · ${t('file.sentZipped', { size: { bytes: packed } })}`}
        </span>
      </div>
      {status === FileStatus.Transferring && (
        <div
          className={styles.progress}
          role="progressbar"
          aria-label={name}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
        >
          <div className={styles.bar} style={{ width: `${percent}%` }} />
        </div>
      )}
    </div>
  );
};
