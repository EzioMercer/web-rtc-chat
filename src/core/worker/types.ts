// What a worker made for one question sends back (see askWorker).
export type WorkerAnswer<Answer> = { answer: Answer } | { error: string };
