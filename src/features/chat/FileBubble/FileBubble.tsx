import { type MouseEvent, type ReactNode, useState } from 'react';
import { type FileMessage, FileStatus, MessageAuthor } from '../../../core/chat/types.ts';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { Later } from '../../../ui/Later/Later.tsx';
import { PartBoundary } from '../../../ui/PartBoundary/PartBoundary.tsx';
import { Picture } from '../../../ui/Picture/Picture.tsx';
import { playerFile } from '../../player/playerFile.ts';
import { NoteFile } from '../../recording/NoteFile/NoteFile.tsx';
import { parseFrame } from '../../../core/chat/parseFrame.ts';
import styles from './FileBubble.module.css';
import { useT } from '../../../hooks/useT.ts';
import { useRestoringText } from '../../../hooks/useRestoringText.ts';
import { frameSeen } from '../../../store/chat/chatSlice.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { fileStateText } from '../fileStateText.ts';
import type { Lit } from '../MessageRow/types.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { cx } from '../../../utils/cx.ts';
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
  // What of its sound was gone to.
  lit?: Lit;
};

// Voice and video messages have their own player, video and sound files another (see features/player), images are
// shown. Tapping the file (its icon, name or picture) opens it (see openFile); the rest of the bubble opens its menu,
// which can also download it. A very long name is cut in the middle, with Show more under it for the whole name (not
// kept, like a long text's). A saved file with something to show is opened from storage near the screen (see
// useFileUrl).
export const FileBubble = ({ chat, file: message, room, lit }: Props) => {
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
  const { name, size, mime, url, transferred, status, from, packed, making } = file;
  const mine = from === MessageAuthor.Me;
  const state = fileStateText(t, file, restoring);
  // How big theirs will be isn't known while they make it smaller.
  const sizeKnown = making === undefined || mine;
  // `transferred` counts what travels: the zipped bytes when it was sent zipped. Ours whose smaller copy is being made
  // shows how far that is.
  const total = packed ?? size;
  const percent = making ?? (total ? Math.round((transferred / total) * 100) : 100);

  // Marked as handled: the bubble then closes its menu, if open, instead of opening it.
  const open = (e: MouseEvent) => {
    e.preventDefault();
    openFile(chat, message);
  };

  const note = { chat, id: message.id };
  const { frame } = message;
  const place = frame && mediaBox(frame);

  // As it is, whatever was sent with it. A drawing (SVG) can say any size of itself, also an absurd one.
  const sized = (width: number, height: number) => {
    const seen = parseFrame({ width, height });

    if (seen && (frame?.width !== width || frame.height !== height)) {
      dispatch(frameSeen({ key: chat, id: message.id, frame: seen }));
    }
  };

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
      const box = <div className={styles.media} style={place} />;

      return url
        ? (
            <PartBoundary of={url}>
              <Later file={playerFile} wait={box}>
                {({ VideoPlayer }) => (
                  <VideoPlayer
                    url={url}
                    name={name}
                    note={note}
                    lit={lit}
                    place={place || undefined}
                    onSize={sized}
                  />
                )}
              </Later>
            </PartBoundary>
          )
        : box;
    }

    return null;
  };

  if (kind === Preview.Voice || kind === Preview.VideoNote) {
    return <div ref={ref}><NoteFile chat={chat} file={file} room={room} lit={lit} /></div>;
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
        <PartBoundary>
          <Later file={playerFile} wait={<div className={styles.sound} />}>
            {({ SoundPlayer }) => <SoundPlayer url={url} name={name} note={note} lit={lit} />}
          </Later>
        </PartBoundary>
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
          {state !== null && (
            <span className={cx(status === FileStatus.Failed && restoring === null && styles.failed)}>
              {sizeKnown ? `${state} · ` : state}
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
