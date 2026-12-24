import { CallStatus, EchoPromptState } from '../../../store/call/types.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { MediaSound } from '../../../ui/MediaSound/MediaSound.tsx';
import { EchoPrompt } from '../EchoPrompt/EchoPrompt.tsx';
import { useCallStreams } from '../useCallStreams.ts';
import { useEchoDetector } from '../useEchoDetector.ts';
import { useEchoGuard } from '../useEchoGuard.ts';

// A call's sound: their voice, and what keeps echoes out of it. It is always there, whichever chat is open, so the
// call is heard all over the app; what is seen of it (CallPanel, SmallVideo) comes and goes without a gap in it.
export const CallSound = () => {
  const { key, status, mic, echoGuard, echoPrompt, remoteStreamVersion } = useAppSelector(state => state.call);
  const active = status === CallStatus.Active;
  const { remote } = useCallStreams(key, false);

  useEchoGuard(key, active && echoGuard && mic);
  useEchoDetector(key, active);

  return (
    <>
      {active && <MediaSound stream={remote} version={remoteStreamVersion} />}
      {echoPrompt === EchoPromptState.Open && <EchoPrompt />}
    </>
  );
};
