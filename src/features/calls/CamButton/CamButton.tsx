import { toggleCam } from '../../../store/thunks/call/toggleCam.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { useT } from '../../../hooks/useT.ts';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import { IconButtonVariant } from '../../../ui/IconButton/IconButtonVariant.ts';

type Props = {
  // With its word under it, as in the call's own chat.
  captioned?: boolean;
};

// Our camera in the call, on or off.
export const CamButton = ({ captioned }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const cam = useAppSelector(state => state.call.cam);

  return (
    <IconButton
      icon={cam ? 'video' : 'videoOff'}
      label={t(cam ? 'call.camOff' : 'call.camOn')}
      caption={captioned ? t('call.caption.camera') : undefined}
      variant={cam ? IconButtonVariant.Neutral : IconButtonVariant.Off}
      onClick={() => dispatch(toggleCam())}
    />
  );
};
