import type { ReactNode } from 'react';
import { Button } from '../Button/Button.tsx';
import { ButtonVariant } from '../Button/ButtonVariant.ts';
import { Dialog } from '../Dialog/Dialog.tsx';
import styles from './ConfirmDialog.module.css';
import { useT } from '../../hooks/useT.ts';

type Props = {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  // Red for something that deletes or can't be undone.
  danger?: boolean;
  // A choice under the question, such as a checkbox.
  option?: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
};

// A yes/no question in the app's own look, used instead of the browser's confirm() (which looks foreign and stops
// the page until it is answered). Like any window, a tap beside it, Escape or Android's back closes it: that is
// Cancel, which changes nothing.
export const ConfirmDialog = ({ title, children, confirmLabel, danger, option, onConfirm, onCancel }: Props) => {
  const t = useT();

  return (
    <Dialog title={title} closeButton={false} onClose={onCancel}>
      <p className={styles.text}>{children}</p>
      {option}
      <div className={styles.buttons}>
        <Button variant={ButtonVariant.Secondary} onClick={onCancel}>{t('common.cancel')}</Button>
        <Button variant={danger ? ButtonVariant.Danger : ButtonVariant.Primary} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
};
