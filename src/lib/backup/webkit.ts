import type { BackupSource } from "./types"

// Only the two kinds of files we ever read are indexed, to keep the map small
// on huge backups (a full iPhone backup is many GB / tens of thousands of files).
const KEEP = /^(Manifest\.db|[0-9a-f]{2}\/[0-9a-f]{40})$/i

/** Strip the leading "<picked-folder-name>/" that webkitRelativePath prepends. */
function stripFirstSegment(path: string): string {
  const slash = path.indexOf("/")
  return slash === -1 ? path : path.slice(slash + 1)
}

/**
 * Eager BackupSource over a webkitdirectory FileList. The browser enumerates the
 * entire tree up front; we read bytes only for the handful of files we touch.
 */
export function createWebkitSource(files: FileList | File[]): BackupSource {
  const map = new Map<string, File>()
  const list = Array.from(files)
  for (const file of list) {
    const rel = stripFirstSegment(file.webkitRelativePath || file.name)
    if (KEEP.test(rel)) map.set(rel.toLowerCase(), file)
  }
  return {
    kind: "webkitdirectory",
    async has(relativePath) {
      return map.has(relativePath.toLowerCase())
    },
    async getBytes(relativePath) {
      const file = map.get(relativePath.toLowerCase())
      if (!file) throw new Error(`Not found: ${relativePath}`)
      return file.arrayBuffer()
    },
  }
}
