import { ready, simplify, type Job } from './simplify';
const port = self as unknown as { onmessage: ((e: MessageEvent<{ id: number; job: Job }>) => void) | null; postMessage(m: unknown, t?: Transferable[]): void };
port.onmessage = async (e) => {
  const { id, job } = e.data; if (!await ready) { port.postMessage({ dead: true }); return; }
  const r = simplify(job);
  port.postMessage({ id, r }, r ? [r.index.buffer, ...(r.attrs ?? []).map((a) => a.array.buffer)] : []);
};
