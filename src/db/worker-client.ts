import * as Comlink from "comlink"
import type { WorkerApi } from "./types"

// Single module-singleton worker for the app lifetime. The Database lives inside
// it; the main thread only ever holds this typed async proxy.
const worker = new Worker(new URL("./sql.worker.ts", import.meta.url), {
  type: "module",
  name: "whatstories-sqlite",
})

export const db: Comlink.Remote<WorkerApi> = Comlink.wrap<WorkerApi>(worker)

/** Wrap a transferable ArrayBuffer for zero-copy hand-off into the worker. */
export function transfer(buffer: ArrayBuffer): ArrayBuffer {
  return Comlink.transfer(buffer, [buffer])
}
