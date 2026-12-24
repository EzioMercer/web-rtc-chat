// Whether we want their video now. `away`: nobody looks at the app (see useAway) and their video is to stop then;
// `video`: they send some; `told`: what they last heard from us. While they send none, they aren't told that we went
// away, only that we are back.
export const videoWanted = (away: boolean, video: boolean, told: boolean): boolean => !away || (told && !video);
