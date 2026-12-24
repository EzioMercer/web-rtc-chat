import { fileStore } from '../storage/fileStore.ts';
import { heldContent } from './heldContent.ts';

// Deletes content whose row is gone, except what a backup being made still reads (see heldContent).
export const removeContent = (ids: string[]): Promise<void> => fileStore.remove(ids.filter(id => !heldContent.has(id)));
