import { useEffect, useRef } from 'react';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import { shortFileName } from '../shortFileName.ts';
import styles from './SendFilesDialog.module.css';

type Props = {
  file: File;
  onRemove: () => void;
};

// One chosen file: a picture shows itself, anything else its icon; then its name and size, and a way to leave it out.
export const PickedFile = ({ file, onRemove }: Props) => {
  const t = useT();
  const format = useFormat();
  const picture = file.type.startsWith('image/');
  const thumb = useRef<HTMLImageElement>(null);

  // A picture's address is made while it is shown, and let go after.
  useEffect(() => {
    const img = thumb.current;

    if (!img) {
      return undefined;
    }

    const url = URL.createObjectURL(file);

    img.src = url;

    return () => {
      img.removeAttribute('src');
      URL.revokeObjectURL(url);
    };
  }, [file]);

  return (
    <li className={styles.file}>
      {picture
        ? <img ref={thumb} className={styles.thumb} alt="" />
        : <span className={styles.icon}><Icon name="file" size={22} /></span>}
      <span className={styles.about}>
        <span className={styles.name} title={file.name} dir="auto">{shortFileName(file.name)}</span>
        <span className={styles.size}>{format.bytes(file.size)}</span>
      </span>
      <IconButton icon="close" label={t('sendFiles.remove', { name: file.name })} onClick={onRemove} />
    </li>
  );
};
