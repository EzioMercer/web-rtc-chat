import styles from './FieldNote.module.css';
import { cx } from '../../../utils/cx.ts';

type Props = {
  // For its field to point at (aria-describedby).
  id: string;
  // What is still to be filled in, said quietly.
  missing?: string;
  // Why what was typed can't be saved.
  error?: string;
};

// Under a field checked while it is typed. Read out when it changes, after what is being read: it comes with the first
// letter, long before the field is done.
export const FieldNote = ({ id, missing, error }: Props) => (
  <div id={id} className={cx(styles.note, error && styles.error)} aria-live="polite">{error ?? missing}</div>
);
