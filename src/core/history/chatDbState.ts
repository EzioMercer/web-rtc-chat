// The chats' database as this tab has it open (see ensureChatDb). Memory only.
export const chatDbState = {
  // The data key it was opened for (a different identity opens it again), and that opening.
  openFor: null as CryptoKey | null,
  opening: null as Promise<void> | null,
  // False where the browser gives no file storage: the chats are then kept in memory, for this tab only.
  persistent: true,
};
