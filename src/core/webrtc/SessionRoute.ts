// How an open connection travels: straight between the devices, or through the TURN relay (see checkRoute).
export enum SessionRoute {
  Direct,
  Relay,
}
