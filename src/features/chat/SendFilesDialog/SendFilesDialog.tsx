import type { ClipboardEvent } from 'react';
import { canBeSmaller } from '../../../core/media/smaller/canBeSmaller.ts';
import { isVideo } from '../../../core/media/smaller/isVideo.ts';
import { useT } from '../../../hooks/useT.ts';
import { sendSmallerChosen } from '../../../store/settings/settingsSlice.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { SegmentedControl } from '../../../ui/SegmentedControl/SegmentedControl.tsx';
import { MessageBox } from '../MessageBox/MessageBox.tsx';
import { PickedFile } from './PickedFile.tsx';
import styles from './SendFilesDialog.module.css';

// How photos and videos go.
enum Quality {
  Smaller,
  Original,
}

type Props = {
  files: File[];
  caption: string;
  // False while they can't go (the manual connection is down).
  canSend: boolean;
  onCaption: (caption: string) => void;
  onRemove: (index: number) => void;
  // Pasted while the window is open: added to the list.
  onAdd: (files: File[]) => void;
  onSend: () => void;
  onClose: () => void;
};

// The files chosen (or pasted, or dropped) before they go, like other messengers: each can be left out, and a
// caption written goes with the first one (each file is a message of its own). Sending, or closing, is left to the
// composer, which keeps the caption as its own text: what was typed before choosing them is the caption, and closing
// the window gives it back. With photos or videos among them it asks whether they go smaller or as they are (this
// device remembers it), and says how big they will be: a photo is made smaller meanwhile, a video once it is sent.
export const SendFilesDialog = ({ files, caption, canSend, onCaption, onRemove, onAdd, onSend, onClose }: Props) => {
  const t = useT();
  const dispatch = useAppDispatch();
  const smaller = useAppSelector(state => state.settings.sendSmaller);

  const paste = (e: ClipboardEvent) => {
    const pasted = Array.from(e.clipboardData.files);

    if (pasted.length) {
      e.preventDefault();
      onAdd(pasted);
    }
  };

  return (
    <Dialog title={t('sendFiles.title', { count: files.length })} onClose={onClose}>
      <ul className={styles.files}>
        {files.map((file, i) => (
          // The same file can be chosen twice: its place in the list is what tells them apart.
          <PickedFile key={i} file={file} smaller={smaller} onRemove={() => onRemove(i)} />
        ))}
      </ul>
      {files.some(canBeSmaller) && (
        <div className={styles.quality}>
          <SegmentedControl
            label={t('sendFiles.quality')}
            options={[
              { value: Quality.Smaller, label: t('sendFiles.smaller') },
              { value: Quality.Original, label: t('sendFiles.original') },
            ]}
            value={smaller ? Quality.Smaller : Quality.Original}
            onChange={quality => dispatch(sendSmallerChosen(quality === Quality.Smaller))}
            wide
          />
          <p className={styles.hint}>
            {t(smaller ? 'sendFiles.smallerText' : 'sendFiles.originalText')}
            {smaller && files.some(file => canBeSmaller(file) && isVideo(file)) && ` ${t('sendFiles.keepOpen')}`}
          </p>
        </div>
      )}
      <div className={styles.caption}>
        <MessageBox
          value={caption}
          placeholder={t('sendFiles.caption')}
          label={t('sendFiles.caption')}
          onChange={onCaption}
          onSend={onSend}
          onPaste={paste}
        />
      </div>
      <Button wide disabled={!canSend} onClick={onSend}>{t('composer.send')}</Button>
    </Dialog>
  );
};
