// Lets everything else that waits run first: between the pieces of a long work.
export const pause = () => new Promise<void>((resolve) => {
  setTimeout(resolve);
});
