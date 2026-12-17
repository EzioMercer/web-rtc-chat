import { useState } from 'react';
import { useT } from '../../../hooks/useT.ts';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { EmojiField } from '../../../ui/EmojiField/EmojiField.tsx';

type Props = {
  onPick: (emoji: string) => void;
  onClose: () => void;
};

// Any emoji as a reaction, beyond the menu's quick ones: put in with the phone's emoji keyboard or the computer's
// emoji panel (there is no list of every emoji in the app). It is chosen as soon as the box holds one.
export const ReactionDialog = ({ onPick, onClose }: Props) => {
  const t = useT();
  const [emoji, setEmoji] = useState('');

  return (
    <Dialog title={t('reactions.choose')} onClose={onClose}>
      <EmojiField
        label={t('reactions.emoji')}
        value={emoji}
        autoFocus
        onChange={(value) => {
          setEmoji(value);

          if (value) {
            onPick(value);
          }
        }}
      />
    </Dialog>
  );
};
