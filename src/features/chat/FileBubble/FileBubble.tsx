import { type MouseEvent, type ReactNode, useState } from 'react';
import { type FileMessage, FileStatus, MessageAuthor } from '../../../core/chat/types.ts';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { Picture } from '../../../ui/Picture/Picture.tsx';
import { VideoNoteBubble } from '../../recording/VideoNoteBubble/VideoNoteBubble.tsx';
import { VoiceBubble } from '../../recording/VoiceBubble/VoiceBubble.tsx';
import { parseFrame } from '../../../core/chat/parseFrame.ts';
import styles from './FileBubble.module.css';
import { useT } from '../../../hooks/useT.ts';
import { useRestoringText } from '../../../hooks/useRestoringText.ts';
import { frameSeen } from '../../../store/chat/chatSlice.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { fileErrorText } from '../fileErrorText.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { openFile } from '../openFile.ts';
import { Preview, previewOf } from '../previewOf.ts';
import { shortFileName } from '../shortFileName.ts';
import { ShowMore } from '../ShowMore/ShowMore.tsx';
import { mediaBox } from './mediaBox.ts';
import { useFileUrl } from './useFileUrl.ts';

type Props = {
  chat: string;
  file: FileMessage;
  // Keeps a voice message's words clear of the time in the corner.
  room: ReactNode;
};

// Playing a video or audio stays there: the bubble's own tap opens its menu (see useRowPress).
const keepTap = (e: MouseEvent) => e.stopPropagation();

// Voice and video messages have their own player; files get an inline preview for images, video and audio. Tapping
// the file (its icon, name or picture) opens it (see openFile); the rest of the bubble opens its menu, which can also
// download it. A very long name is cut in the middle, with Show more under it for the whole name (not kept, like a
// long text's). A saved file with something to show is opened from storage near the screen (see useFileUrl).
export const FileBubble = ({ chat, file: message, room }: Props) => {
  const t = useT();
  const dispatch = useAppDispatch();
  const format = useFormat();
  const restoring = useRestoringText(chat, message.id);
  const kind = previewOf(message);
  const { ref, url: openedUrl, error: openError, openable } = useFileUrl(chat, message, kind !== null);
  const [wholeName, setWholeName] = useState(false);
  const file: FileMessage = openError !== null
    ? { ...message, url: null, status: FileStatus.Failed, error: openError }
    : { ...message, url: openedUrl };
  const { name, size, mime, url, transferred, status, from, error, packed, making } = file;
  const mine = from === MessageAuthor.Me;
  // `transferred` counts what travels: the zipped bytes when it was sent zipped. Ours whose smaller copy is being made
  // shows how far that is.
  const total = packed ?? size;
  const percent = making ?? (total ? Math.round((transferred / total) * 100) : 100);

  // Marked as handled: the bubble then closes its menu, if open, instead of opening it.
  const open = (e: MouseEvent) => {
    e.preventDefault();
    openFile(chat, message);
  };

  const { frame } = message;
  const place = frame && mediaBox(frame);

  // As it is, whatever was sent with it. A drawing (SVG) can say any size of itself, also an absurd one.
  const sized = (width: number, height: number) => {
    const seen = parseFrame({ width, height });

    if (seen && (frame?.width !== width || frame.height !== height)) {
      dispatch(frameSeen({ key: chat, id: message.id, frame: seen }));
    }
  };

  // What is happening to it now, if anything.
  const progress = () => {
    if (making !== undefined) {
      return t(mine ? 'file.makingSmaller' : 'file.gettingReady', { percent });
    }

    if (file.queued) {
      return t('file.turn');
    }

    if (status === FileStatus.Transferring) {
      return t(mine ? 'file.sending' : 'file.receiving', { percent });
    }

    return status === FileStatus.Waiting && restoring === null ? t(file.tried ? 'file.again' : 'file.waiting') : null;
  };

  const doing = progress();
  // How big theirs will be isn't known while they make it smaller.
  const sizeKnown = making === undefined || mine;

  // While it is coming or closed, a picture's or video's place is as big, if its size is known.
  const preview = () => {
    if (!url && (!place || status === FileStatus.Failed)) {
      return null;
    }

    if (kind === Preview.Picture) {
      return url
        ? (
            <button className={styles.picture} type="button" tabIndex={-1} aria-hidden="true" onClick={open}>
              <Picture className={styles.media} source={url} type={mime} style={place} onSize={sized} />
            </button>
          )
        : <div className={styles.media} style={place} />;
    }

    if (kind === Preview.Video) {
      return url
        ? (
            <video
              className={styles.media}
              style={place}
              src={url}
              aria-label={name}
              controls
              playsInline
              // Firefox (162 too) stays at the start of many videos that read only their beginning before Play.
              preload="auto"
              onClick={keepTap}
              onLoadedMetadata={e => sized(e.currentTarget.videoWidth, e.currentTarget.videoHeight)}
            />
          )
        : <div className={styles.media} style={place} />;
    }

    return null;
  };

  if (kind === Preview.Voice) {
    return <div ref={ref}><VoiceBubble chat={chat} file={file} room={room} /></div>;
  }

  if (kind === Preview.VideoNote) {
    return <div ref={ref}><VideoNoteBubble chat={chat} file={file} /></div>;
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
      {kind === Preview.Audio && openable && (
        // Another one once it is read: the browser would keep playing the old address.
        <audio
          key={url}
          className={styles.audio}
          src={url ?? undefined}
          aria-label={name}
          controls
          inert={!url}
          onClick={keepTap}
        />
      )}
      <div className={styles.info}>
        {openable
          ? <button className={styles.open} type="button" onClick={open}>{label}</button>
          : <span className={styles.open}>{label}</span>}
        {shownName !== name && (
          <span className={styles.more}>
            <ShowMore onShow={() => setWholeName(true)} />
          </span>
        )}
        <span className={styles.meta}>
          {restoring !== null && `${restoring} · `}
          {doing !== null && (sizeKnown ? `${doing} · ` : doing)}
          {status === FileStatus.Failed && (
            <span className={styles.failed}>
              {fileErrorText(t, error)}
              {' '}
              ·
              {' '}
            </span>
          )}
          {sizeKnown && format.bytes(size)}
          {packed !== undefined && status !== FileStatus.Waiting
            && ` · ${t('file.sentZipped', { size: { bytes: packed } })}`}
        </span>
      </div>
      {(making === undefined ? status === FileStatus.Transferring && !file.queued : mine) && (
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
