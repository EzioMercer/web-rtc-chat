// The QR code reader (jsQR), loaded only when scanning.
export const loadQrDecoder = () => import('jsqr').then(module => module.default);
