import styles from './EmojiPicker.module.css';

type Props = {
  emoji: string;
  // Its name, for screen readers and as its tooltip.
  name: string;
  onPick: (emoji: string) => void;
};

// One emoji of the grid.
export const EmojiButton = ({ emoji, name, onPick }: Props) => (
  <button type="button" className={styles.emoji} aria-label={name} title={name} onClick={() => onPick(emoji)}>
    {emoji}
  </button>
);
