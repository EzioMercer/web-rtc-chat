import { closeFloat } from '../../../core/floating/closeFloat.ts';
import { floatKind } from '../../../core/floating/floatKind.ts';
import { FloatKind } from '../../../core/floating/types.ts';
import { theirVideo } from '../../../store/call/theirVideo.ts';
import { openFloating } from '../../../store/thunks/call/openFloating.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { useT } from '../../../hooks/useT.ts';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import { IconButtonVariant } from '../../../ui/IconButton/IconButtonVariant.ts';

type Props = {
  // With its word under it, as in the call's own chat.
  captioned?: boolean;
};

// Their video in a window over all other programs, so it is seen with the browser minimized: opens it, or closes it.
// Not shown while there is no video of theirs, nor where the browser has no such windows.
export const FloatButton = ({ captioned }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const floating = useAppSelector(state => state.call.floating);
  const video = useAppSelector(state => theirVideo(state.call));

  if (floatKind() === FloatKind.None || (!video && !floating)) {
    return null;
  }

  return (
    <IconButton
      icon="float"
      label={t(floating ? 'call.closeFloat' : 'call.openFloat')}
      caption={captioned ? t('call.caption.window') : undefined}
      variant={floating ? IconButtonVariant.Success : IconButtonVariant.Neutral}
      onClick={() => (floating ? closeFloat() : void dispatch(openFloating()))}
    />
  );
};
