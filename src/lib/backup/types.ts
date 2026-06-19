/**
 * Abstraction over a selected iOS-backup <UDID>/ directory. Implemented twice:
 * over a FileSystemDirectoryHandle (FSA, lazy) and over a webkitdirectory
 * FileList (eager). Paths are POSIX-relative to the picked root, e.g.
 * "Manifest.db" or "ab/abcdef...<40 hex>".
 */
export interface BackupSource {
  readonly kind: "fsa" | "webkitdirectory"
  /** Whether a file exists at the relative path (cheap; no full read). */
  has(relativePath: string): Promise<boolean>
  /** Read a file's full bytes. Throws if the path does not exist. */
  getBytes(relativePath: string): Promise<ArrayBuffer>
}
