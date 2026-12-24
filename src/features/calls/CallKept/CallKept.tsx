import { hangUp } from '../../../store/thunks/call/hangUp.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useT } from '../../../hooks/useT.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';

// When the call's panel can't be drawn: the call itself goes on (they are still heard: CallSound), and it can be ended.
export const CallKept = () => {
  const dispatch = useAppDispatch();
  const t = useT();

  return <Button variant={ButtonVariant.Danger} onClick={() => dispatch(hangUp())}>{t('call.hangUp')}</Button>;
};
