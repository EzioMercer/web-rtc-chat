// One build of the app: its name, and when it was made (ms), which says which of two is newer.
export type AppVersion = {
  version: string;
  built: number;
};

export type AppUpdate = AppVersion & {
  // Its files are on this device already (or those of one between): a reload opens it at once.
  kept: boolean;
};
