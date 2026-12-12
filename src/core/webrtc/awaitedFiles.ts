// The other side's files offered on the control channel whose own channel hasn't started yet (see receiveFileOffer),
// also copies of ones we deleted: conversation key -> our ids for them. If the connection closes first, they show as
// failed (they come again with the next one).
export const awaitedFiles = new Map<string, Set<string>>();
