import { useT } from '../../../hooks/useT.ts';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { EmojiPicker } from '../../../ui/EmojiPicker/EmojiPicker.tsx';

type Props = {
  onPick: (emoji: string) => void;
  onClose: () => void;
};

// Any emoji as a reaction, beyond the menu's quick ones: chosen in the grid, found by its words, or put in with the
// keyboard or the computer's emoji panel.
export const ReactionDialog = ({ onPick, onClose }: Props) => {
  const t = useT();

  return (
    <Dialog title={t('reactions.choose')} onClose={onClose}>
      <EmojiPicker onPick={onPick} />
    </Dialog>
  );
};
