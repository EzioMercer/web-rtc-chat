// The videos phones, cameras and browsers make, of the kinds that can be read (see openVideo).
const VIDEO = /^video\/(?:mp4|x-m4v|quicktime|3gpp|webm|x-matroska|matroska)$/;

// Whether a chosen file is a video that may be made smaller. That takes long, so it is done only once it is sent; a
// photo's smaller copy is made as soon as it is chosen.
export const isVideo = ({ type }: File): boolean => VIDEO.test(type);
