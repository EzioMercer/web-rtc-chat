// What a worker made for one question sends back (see askWorker): its answer, or why it has none, and before it what
// it tells the page on the way (`told`).
export type WorkerAnswer<Answer, Told = never> = { answer: Answer } | { error: string } | { told: Told };

// Tells the page something on the way to the answer; resolves once the page has dealt with it, so a worker that waits
// never gets ahead of it.
export type TellPage<Told> = (told: Told, transfer?: Transferable[]) => Promise<void>;
