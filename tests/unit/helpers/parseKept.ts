import { parseControl } from '../../../src/core/webrtc/parseControl.ts';
import { ControlType, type KeptSignal } from '../../../src/core/webrtc/types.ts';

// What is left of one change of the chat once its batch is checked: null if it was left out.
export const parseKept = (value: unknown): KeptSignal | null => {
  const message = parseControl(JSON.stringify({ t: ControlType.Batch, n: 1, items: [value] }));

  return message?.t === ControlType.Batch ? message.items[0] ?? null : null;
};
