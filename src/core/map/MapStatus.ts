// How the map's downloads go: fine, the device is offline, or OpenFreeMap isn't answering. Not saved.
export enum MapStatus {
  Fine = 0,
  Offline = 1,
  Down = 2,
}
