import { useEffect } from 'react';
import { BackupProgress } from './features/backup/BackupProgress/BackupProgress.tsx';
import { FailedScreen } from './features/app/FailedScreen/FailedScreen.tsx';
import { Messenger } from './features/app/Messenger/Messenger.tsx';
import { OtherTabScreen } from './features/app/OtherTabScreen/OtherTabScreen.tsx';
import { Starting } from './features/app/Starting/Starting.tsx';
import { SetupScreen } from './features/setup/SetupScreen/SetupScreen.tsx';
import { UnlockScreen } from './features/setup/UnlockScreen/UnlockScreen.tsx';
import { whenIdle } from './core/loading/whenIdle.ts';
import { laterWindows } from './features/later/laterWindows.ts';
import { initApp } from './store/thunks/app/initApp.ts';
import { useAppDispatch } from './store/useAppDispatch.ts';
import { useAppSelector } from './store/useAppSelector.ts';
import { AppPhase } from './store/app/types.ts';
import { ErrorBoundary } from './ui/ErrorBoundary/ErrorBoundary.tsx';

let started = false;

export const App = () => {
  const dispatch = useAppDispatch();
  const phase = useAppSelector(state => state.app.phase);
  const failure = useAppSelector(state => state.app.failure);
  const showing = [AppPhase.Setup, AppPhase.Locked, AppPhase.Ready].includes(phase);

  useEffect(() => {
    // Once per page, also under StrictMode's double effects.
    if (!started) {
      started = true;
      void dispatch(initApp());
    }
  }, [dispatch]);

  // Once the first screen shows, so opening a window never waits for its file.
  useEffect(() => {
    if (showing) {
      whenIdle(() => void laterWindows.load()
        .then(({ refreshColors }) => dispatch(refreshColors()))
        .catch(() => undefined));
    }
  }, [dispatch, showing]);

  const screen = () => {
    switch (phase) {
      case AppPhase.Loading:
        return <Starting />;
      case AppPhase.Setup:
        return <SetupScreen />;
      case AppPhase.Locked:
        return <UnlockScreen />;
      case AppPhase.Ready:
        return <Messenger />;
      case AppPhase.OtherTab:
        return <OtherTabScreen />;
      case AppPhase.Failed:
        return failure && <FailedScreen failure={failure} />;
    }
  };

  return (
    // An error that nothing closer caught (see PartBoundary). Everything but the screen is still there: the
    // connections, a call, the words being written.
    <ErrorBoundary fallback={(caught, retry) => <FailedScreen failure={caught} onRetry={retry} />}>
      {screen()}
      <BackupProgress />
    </ErrorBoundary>
  );
};
