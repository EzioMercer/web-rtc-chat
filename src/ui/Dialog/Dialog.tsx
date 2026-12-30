import { useEffectEvent, useLayoutEffect, useRef, useState, type ReactNode, type SyntheticEvent } from 'react';
import { createPortal } from 'react-dom';
import { cx } from '../../utils/cx.ts';
import { hasKeyboard } from '../../utils/hasKeyboard.ts';
import { IconButton } from '../IconButton/IconButton.tsx';
import { IconButtonVariant } from '../IconButton/IconButtonVariant.ts';
import styles from './Dialog.module.css';
import { openWindows } from './openWindows.ts';
import { usePage } from '../../hooks/usePage.ts';
import { useT } from '../../hooks/useT.ts';
import { useAppSelector } from '../../store/useAppSelector.ts';

type Props = {
  title: string;
  children: ReactNode;
  // Buttons before the X (IconButton, Quiet), such as one that opens a menu.
  actions?: ReactNode;
  // The X button, a tap beside the window, Escape or Android's back (those two go to onBack when there is one).
  onClose: () => void;
  // For a window opened from another one: a back button before the title returns to it (so do Escape and Android's
  // back), while the X closes both.
  onBack?: () => void;
  // Doing something that must not be cut off: nothing closes the window (no X, back, tap beside, Escape or Android's
  // back) until it is done.
  busy?: boolean;
  // False for a window whose own buttons answer it, Cancel among them: an X beside Cancel would only repeat it.
  closeButton?: boolean;
  // In the app's own colours when those of a colour file are hard to see (see partsCss): the windows that lead back out
  // of them.
  ownColors?: boolean;
};

// The window that closed in this task, until the task ends: another one opened then replaces it (Settings ->
// Language), so it appears without the opening animation, as a page turned inside the same window. (Not the same
// window: in development React closes and opens each one again at once, to check its effects.)
let closing: object | null = null;

// A modal over the whole app, or the tab it is drawn in (see usePage): the browser's own <dialog>, opened with
// showModal(), so the browser keeps it on top of everything (a call in full screen too), keeps focus inside it, blocks
// the page behind it, puts focus back where it was when it closes, and lets only the top one hear Escape when a
// question opens over another window.
export const Dialog = ({
  title,
  children,
  actions,
  onClose,
  onBack,
  busy = false,
  closeButton = true,
  ownColors = false,
}: Props) => {
  const t = useT();
  const page = usePage();
  const look = useAppSelector(state => state.theme.look);
  const ref = useRef<HTMLDialogElement>(null);
  // Whether a press started beside the window: a click whose press began inside (selecting text) and ended beside
  // it must not close it.
  const pressedBeside = useRef(false);
  // Set once React is taking the window away: the close event our own close() sends then must not count as the
  // browser closing it (a window replaced by another would close both).
  const gone = useRef(false);
  // The content is drawn only once the window is open: a hidden element can't take focus, so a field's autoFocus
  // would do nothing, and showModal() would focus the first button instead.
  const [open, setOpen] = useState(false);

  const closeNow = useEffectEvent(() => {
    if (!busy) {
      onClose();
    }
  });

  useLayoutEffect(() => {
    const dialog = ref.current;

    if (!dialog) {
      return undefined;
    }

    gone.current = false;

    if (closing !== null && closing !== ref) {
      dialog.classList.add(styles.replacing);
    }

    dialog.showModal();
    // The window itself rather than its first button (an outline around the X would look like a choice made); a
    // field with autoFocus takes it from here once the content is drawn.
    dialog.focus();
    setOpen(true);

    // A window of the app's own page.
    if (page === document) {
      openWindows.add({ dialog, close: () => closeNow() });
    }

    return () => {
      gone.current = true;
      openWindows.remove(dialog);
      // While the window is still in the page, so the browser puts focus back on what opened it.
      dialog.close();
      closing = ref;
      queueMicrotask(() => {
        closing = null;
      });

      // On a phone, focus back in a text field would pop up the on-screen keyboard nobody asked for.
      if (!hasKeyboard() && page.activeElement?.matches('input, textarea, [contenteditable="true"]')) {
        (page.activeElement as HTMLElement).blur();
      }
    };
  }, [page]);

  // Still drawn after the browser closed it: the same window shows another page now (a parent drawing "Change
  // protection", then Settings, in the same place keeps this <dialog>), so it opens again.
  useLayoutEffect(() => {
    const dialog = ref.current;

    if (dialog && !gone.current && !dialog.open) {
      dialog.showModal();
    }
  });

  const leave = onBack ?? onClose;

  // React events bubble through portals to the component that opened the dialog; keep them here.
  const stop = (e: SyntheticEvent) => e.stopPropagation();

  return createPortal(
    <dialog
      ref={ref}
      className={styles.dialog}
      role={closeButton ? 'dialog' : 'alertdialog'}
      aria-label={title}
      tabIndex={-1}
      data-theme={ownColors ? look : undefined}
      data-colors={ownColors ? '' : undefined}
      onCancel={(e) => {
        // Not to a window under it (React passes it on through the portal), which would close that too.
        stop(e);

        // The browser won't let it be stopped (see onClose): it closes the window once it is done with this Escape,
        // and onClose follows then. Opening another window now would get it closed by the same Escape.
        if (!e.cancelable) {
          return;
        }

        // Escape or Android's back: our code decides, the browser doesn't close the window by itself.
        e.preventDefault();

        if (!busy) {
          leave();
        }
      }}
      onClose={(e) => {
        stop(e);

        // The browser closed it anyway: it does so on a second Escape or back without a tap in between, so a page
        // can't trap people. The event comes a moment later, so it may be from a close that was followed by opening
        // it again (React does that in development), and then it is open by now.
        if (gone.current || e.currentTarget.open) {
          return;
        }

        if (busy) {
          e.currentTarget.showModal();
        } else {
          leave();
        }
      }}
      onPointerDown={(e) => {
        stop(e);
        pressedBeside.current = e.target === e.currentTarget;
      }}
      onKeyDown={stop}
      onClick={(e) => {
        stop(e);

        // The <dialog> fills the screen around the card, so a click on it itself is a tap beside the window.
        if (e.target === e.currentTarget && pressedBeside.current && !busy) {
          onClose();
        }
      }}
    >
      <div className={styles.card}>
        <div className={cx(styles.header, onBack && !busy && styles.withBack)}>
          {onBack && !busy && (
            <IconButton icon="back" label={t('common.back')} variant={IconButtonVariant.Quiet} onClick={onBack} />
          )}
          <h2 className={styles.title}>{title}</h2>
          {actions}
          {closeButton && !busy && (
            <IconButton icon="close" label={t('common.close')} variant={IconButtonVariant.Quiet} onClick={onClose} />
          )}
        </div>
        {open && <div className={styles.body}>{children}</div>}
      </div>
    </dialog>,
    page.body,
  );
};
