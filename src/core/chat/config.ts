// The longest text message or caption (in UTF-16 units, as the text box counts them), sent or accepted: 2^14. Far more
// than anyone writes in a chat (Telegram and WhatsApp stop at 4,096), and well inside one control channel message (see
// MAX_CONTROL_CHARS).
export const MAX_TEXT_CHARS = 16_384;
