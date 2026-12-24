import { hangUp } from '../../../store/thunks/call/hangUp.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useT } from '../../../hooks/useT.ts';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import { IconButtonVariant } from '../../../ui/IconButton/IconButtonVariant.ts';

type Props = {
  // With its word under it, as in the call's own chat.
  captioned?: boolean;
};

// Ends the call.
export const HangUpButton = ({ captioned }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();

  return (
    <IconButton
      icon="hangUp"
      label={t('call.hangUp')}
      caption={captioned ? t('call.caption.end') : undefined}
      variant={IconButtonVariant.Danger}
      onClick={() => dispatch(hangUp())}
    />
  );
};
