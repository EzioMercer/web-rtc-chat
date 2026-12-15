// A message sent from the Forward window (see forwardMessages): the reply being written in that chat stays for what is
// sent next there, and `forwarded` puts the mark on it (see ForwardMark).
export type Forwarding = {
  forwarded: boolean;
};
