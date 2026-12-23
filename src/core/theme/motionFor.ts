import { AnimationsChoice, type DeviceLook, Motion } from './types.ts';

// Whether things move, for a choice on a device. index.html's script decides the same way (see lookFor).
export const motionFor = (animations: AnimationsChoice, device: DeviceLook): Motion => {
  const still = animations === AnimationsChoice.System ? device.still : animations === AnimationsChoice.Off;

  return still ? Motion.Off : Motion.On;
};
