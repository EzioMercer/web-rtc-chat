// The system shows one of each at most: a newer one takes the place of the one before (its `tag`, which the service
// worker sends back when it is tapped).
export enum NoticeTag {
  News = 'news',
  Call = 'call',
}

// Whether the system's notifications can be shown.
export enum NoticeAccess {
  // Not in this browser (or, on iPhones, not outside the installed app).
  Unsupported,
  // Once the user allows it: the browser asks (see askNotices).
  Ask,
  Allowed,
  Blocked,
}

export type Notice = {
  title: string;
  body: string;
  // Without the system's sound.
  silent: boolean;
  // Something new in it: it pops up again although one with its tag is already there.
  again: boolean;
  // It stays on the screen until it is tapped or closed, where the system can (computers).
  stays: boolean;
};
