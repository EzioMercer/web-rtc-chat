# features/calls

Always there (in Messenger): CallSound (their voice, the echo guard and its question). In the call's own chat: CallPanel
(controls), CallStage (videos), CallKept (Hang up, when the panel can't be drawn). While another chat or the list is
open: CallBanner (the bar: mute, hang up, back to the call), SmallVideo (their video, dragged about). Over other
programs: FloatingCall (the window from core/floating, drawn into by a portal: its styles are a copy, its `window`
another), FloatButton, useAutoFloat (the browser opens it by itself), useFloatingWindow. Shared: MicButton, CamButton,
HangUpButton, usePip (a small picture to drag), pipSize, useBoxSize, useCallStreams (the live streams, read as an
outside store). EchoPrompt, useEchoGuard, useEchoDetector, useCallStats, useCallSounds (ringing), usePausedVideo (their
video stops while nobody looks: useAway)
