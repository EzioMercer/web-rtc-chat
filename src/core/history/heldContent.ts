// Saved content a backup being made still has to read (see collectBackup). A file deleted meanwhile leaves its chat at
// once; its bytes go when the backup is done (see removeContent). Memory only: after a closed tab they are leftovers
// (see removeLostContent).
const held = new Set<string>();

export const heldContent = {
  hold: (ids: string[]) => ids.forEach(id => held.add(id)),
  has: (id: string) => held.has(id),
  release: () => held.clear(),
};
