import { toggleMic } from '../../../store/thunks/call/toggleMic.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { useT } from '../../../hooks/useT.ts';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import { IconButtonVariant } from '../../../ui/IconButton/IconButtonVariant.ts';

type Props = {
  // With its word under it, as in the call's own chat.
  captioned?: boolean;
};

// Our microphone in the call, on or off.
export const MicButton = ({ captioned }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const mic = useAppSelector(state => state.call.mic);

  return (
    <IconButton
      icon={mic ? 'mic' : 'micOff'}
      label={t(mic ? 'call.mute' : 'call.unmute')}
      caption={captioned ? t('call.caption.mute') : undefined}
      variant={mic ? IconButtonVariant.Neutral : IconButtonVariant.Off}
      onClick={() => dispatch(toggleMic())}
    />
  );
};
