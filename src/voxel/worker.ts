import { WorkerCore, type FromWorker, type ToWorker } from './workerCore';

export type { FromWorker, GridEntry, ToWorker } from './workerCore';

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<ToWorker>) => void) | null;
  postMessage(m: FromWorker, transfer?: Transferable[]): void;
};
// A yield to the message loop between builds: a message to ourselves comes back after the messages already queued.
const channel = new MessageChannel();
let wake: (() => void) | null = null;
channel.port1.onmessage = () => {
  const w = wake;
  wake = null;
  w?.();
};
const pause = () =>
  new Promise<void>((resolve) => {
    wake = resolve;
    channel.port2.postMessage(0);
  });
const core = new WorkerCore((m, transfer) => scope.postMessage(m, transfer ?? []), undefined, pause);
scope.onmessage = (e) => core.handle(e.data);
