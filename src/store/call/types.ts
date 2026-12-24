export enum CallStatus {
  Idle,
  Outgoing,
  Incoming,
  Active,
}

export enum EchoPromptState {
  None,
  Open,
  Done,
}

export type CallState = {
  // Conversation the call belongs to (only one call at a time).
  key: string | null;
  status: CallStatus;
  // The call was started as a video call (either side can still turn its camera on or off).
  video: boolean;
  mic: boolean;
  // Our camera is on and goes out. Off: turned off, or none yet (an audio call, or answered with audio only).
  cam: boolean;
  // Our camera is a phone's back one: its picture isn't shown mirrored.
  rearCamera: boolean;
  remoteMic: boolean;
  // Their camera is on, as their call state says; until it comes, what the call's kind says.
  remoteCam: boolean;
  // We share our screen / they share theirs (it goes out instead of the camera).
  screen: boolean;
  remoteScreen: boolean;
  // What we last told them: that we look at their video, or don't, so they needn't send it (see tellWatching).
  watching: boolean;
  // The small video over the other chats (see SmallVideo) was closed: only the bar shows the call there, until the
  // call's own chat is opened again.
  smallClosed: boolean;
  // The call is in a floating window over all other programs (core/floating holds the window).
  floating: boolean;
  // Echo guard in this call: our microphone is turned off while they talk, so they can't hear themselves through our
  // speaker. Starts from the setting; the call's button changes it for this call only.
  echoGuard: boolean;
  // The question "turn on echo guard?" after they told us they hear an echo: not asked yet, showing, or asked (it
  // is asked once per call).
  echoPrompt: EchoPromptState;
  // Bumped whenever our camera's track in our MediaStream (kept outside the store) is replaced or added.
  localStreamVersion: number;
  // Bumped whenever the remote MediaStream (kept outside the store) gets new tracks.
  remoteStreamVersion: number;
};
