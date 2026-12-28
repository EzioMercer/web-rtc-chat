import { createClock } from './createClock.ts';
import { createDatabases } from './createDatabases.ts';
import { createDevice } from './createDevice.ts';
import { createNetwork } from './createNetwork.ts';
import { START } from './createPage.ts';
import { createWorkers } from './createWorkers.ts';

// A small world of its own for one test: a clock, a network and as many devices as it makes.
export const createWorld = async () => {
  const clock = createClock();
  const network = createNetwork(clock);
  const databases = await createDatabases(clock);
  const workers = await createWorkers(clock, databases);

  return {
    clock,
    network,
    // The world's time now, as every device should know it.
    time: () => START + clock.now(),
    device: (name: string, seed: number) => createDevice(name, seed, { clock, network, databases, workers }),
  };
};
