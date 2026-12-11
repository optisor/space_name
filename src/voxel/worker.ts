import { WorkerCore, type FromWorker, type ToWorker } from './workerCore';

export type { FromWorker, GridEntry, ToWorker } from './workerCore';

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<ToWorker>) => void) | null;
  postMessage(m: FromWorker, transfer?: Transferable[]): void;
};
const core = new WorkerCore((m, transfer) => scope.postMessage(m, transfer ?? []));
scope.onmessage = (e) => core.handle(e.data);
