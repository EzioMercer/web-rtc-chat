import type { UnknownAction } from '@reduxjs/toolkit';
import type { Message } from '../../../src/core/chat/types.ts';
import type { AppThunk, RootState } from '../../../src/store/store.ts';
import type { Clock } from './createClock.ts';
import { createCrypto } from './createCrypto.ts';
import type { Databases } from './createDatabases.ts';
import type { Network } from './createNetwork.ts';
import { type App, createPage, type Machine } from './createPage.ts';
import { createRandom } from './createRandom.ts';
import { MemoryFile } from './files.ts';
import type { Film } from './videos.ts';
import { Outlook } from '../../../src/core/media/smaller/Outlook.ts';
import { chatOf } from '../../../src/core/chat/chatOf.ts';

type Page = Awaited<ReturnType<typeof createPage>>;

export type Around = { clock: Clock; network: Network; databases: Databases };

// One of a test's devices, with the app open on it.
export const createDevice = async (name: string, seed: number, { clock, network, databases }: Around) => {
  const random = createRandom(seed);
  let online = true;
  const machine: Machine = {
    name,
    storage: databases.storage(),
    random,
    crypto: createCrypto(random),
    isOnline: () => online,
    problems: [],
    downloads: [],
    position: { lat: 40, lng: 50 },
    full: false,
    drawMs: 100,
    film: { ms: 1_000, outlook: Outlook.Later, breaks: 0 },
  };
  let page: Page | null = null;

  const here = () => {
    if (!page) {
      throw new Error(`The app isn't open on ${name}`);
    }

    return page;
  };

  const device = {
    name,
    // What its app complained of in the console.
    problems: machine.problems,
    downloads: machine.downloads,
    get app(): App {
      return here().app;
    },
    get state(): RootState {
      return here().app.store.getState();
    },
    // Does what one of the app's screens would.
    do: <T>(make: (app: App) => AppThunk<T> | UnknownAction): T => here().app.store.dispatch(
      make(here().app) as AppThunk<T>,
    ),
    // The same, and waits until it is done.
    finish: <T>(make: (app: App) => AppThunk<Promise<T>>): Promise<T> => device.wait(device.do(make)),
    // Lets time pass until `work` is done.
    wait: async <T>(work: Promise<T>): Promise<T> => {
      let done = false;

      // What went wrong is the caller's to see, below.
      void work.catch(() => undefined).finally(() => {
        done = true;
      });

      if (!await clock.until(() => done, 5 * 60_000)) {
        throw new Error(`Never done on ${name}`);
      }

      return work;
    },
    messages: (chat: string): Message[] => chatOf(device.state.chat, chat).messages,
    file: (fileName: string, content: string | Uint8Array<ArrayBuffer>, type = ''): File => new MemoryFile(
      [content],
      fileName,
      { type },
    ) as unknown as File,
    open: async () => {
      page = await createPage(machine, clock, network, databases);
      device.do(app => app.initApp());
      await clock.finish();
    },
    // The page is gone at once: what wasn't written yet is lost.
    close: () => {
      page?.leave();
      page = null;
    },
    reload: async () => {
      device.close();
      await device.open();
    },
    goOffline: () => {
      online = false;
      network.changed();
      page?.tell('offline');
    },
    goOnline: () => {
      online = true;
      network.changed();
      page?.tell('online');
    },
    move: (lat: number, lng: number) => {
      machine.position = { lat, lng };
      page?.moved();
    },
    // Its storage is full, or has room again.
    fill: (full: boolean) => {
      machine.full = full;
    },
    // Reading a photo takes it this long from now on.
    drawIn: (ms: number) => {
      machine.drawMs = ms;
    },
    // How it makes videos smaller from now on.
    filmIn: (film: Partial<Film>) => {
      Object.assign(machine.film, film);
    },
    show: (visible: boolean) => here().show(visible),
    get isOpen() {
      return page !== null;
    },
    get isOnline() {
      return online;
    },
  };

  await device.open();

  return device;
};

export type Device = Awaited<ReturnType<typeof createDevice>>;
