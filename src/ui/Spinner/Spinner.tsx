import styles from './Spinner.module.css';

type Props = {
  // Read out by screen readers: what is being waited for.
  label: string;
  size?: number;
};

// Something is under way: a turning ring.
export const Spinner = ({ label, size = 18 }: Props) => (
  <span className={styles.spinner} style={{ width: size, height: size }} role="status" aria-label={label} />
);
