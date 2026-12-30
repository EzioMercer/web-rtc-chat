import { useRef, useState } from 'react';
import { type FileMessage, FileStatus, MessageAuthor } from '../../../core/chat/types.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useRestoringText } from '../../../hooks/useRestoringText.ts';
import { useT } from '../../../hooks/useT.ts';
import { useThumb } from '../../../hooks/useThumb.ts';
import { showInChat } from '../../../store/thunks/chat/showInChat.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { Menu } from '../../../ui/Menu/Menu.tsx';
import { MenuItem } from '../../../ui/Menu/MenuItem.tsx';
import { useFileUrl } from '../../chat/FileBubble/useFileUrl.ts';
import { fileStateText } from '../../chat/fileStateText.ts';
import { openFile } from '../../chat/openFile.ts';
import { Preview, previewOf } from '../../chat/previewOf.ts';
import styles from './MediaGrid.module.css';
import type { LineProps } from './types.ts';

type Props = LineProps & {
  file: FileMessage;
};

// A photo or video in the grid: its small picture, or, while there is none, what it is and its size or what is up with
// it. A tap opens its menu: Open (as in the chat) and Show in chat.
export const MediaTile = ({ chat, name, file: message, today }: Props) => {
  const t = useT();
  const format = useFormat();
  const dispatch = useAppDispatch();
  const restoring = useRestoringText(chat, message.id);
  const { ref, error, openable } = useFileUrl(chat, message, false);
  const url = useThumb(chat, message, openable, ref);
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const file: FileMessage = error === null ? message : { ...message, status: FileStatus.Failed, error };
  const state = fileStateText(t, file, restoring);
  const isVideo = previewOf(file) === Preview.Video;

  const label = [
    t(isVideo ? 'quote.videoFile' : 'quote.photo'),
    file.from === MessageAuthor.Me ? t('quote.you') : name,
    `${format.day(file.at, today)} ${format.time(file.at)}`,
    state,
  ].filter(Boolean).join(', ');

  const close = () => setOpen(false);

  return (
    <li className={styles.tile} data-item={message.id}>
      <div ref={ref}>
        <button
          ref={button}
          className={styles.open}
          type="button"
          title={file.name}
          aria-label={label}
          aria-haspopup="menu"
          aria-expanded={open}
          // The grid moves the one Tab stop (see useRoving).
          tabIndex={-1}
          onClick={() => setOpen(!open)}
        >
          {url
            ? <img className={styles.image} src={url} alt="" />
            : (
                <>
                  <Icon name={isVideo ? 'video' : 'camera'} size={22} />
                  <span className={styles.about}>{state ?? format.bytes(file.size)}</span>
                </>
              )}
          {url && isVideo && <span className={styles.mark}><Icon name="video" size={16} /></span>}
        </button>
      </div>
      {open && (
        <Menu label={label} anchor={() => button.current} onClose={close}>
          {openable && (
            <MenuItem
              onPick={() => {
                close();
                openFile(chat, message);
              }}
            >
              {t('menu.open')}
            </MenuItem>
          )}
          <MenuItem onPick={() => void dispatch(showInChat({ key: chat, id: message.id, focus: true }))}>
            {t('contactPage.showInChat')}
          </MenuItem>
        </Menu>
      )}
    </li>
  );
};
