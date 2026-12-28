// Resolves once an IndexedDB transaction is written, all of it; rejects when none of it is.
export const committed = (tx: IDBTransaction): Promise<void> => new Promise((resolve, reject) => {
  tx.oncomplete = () => resolve();
  tx.onerror = () => reject(tx.error);
  tx.onabort = () => reject(tx.error ?? new Error('Saving was cancelled.'));
});
