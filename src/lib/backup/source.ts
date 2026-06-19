import type { BackupSource } from "./types"
import { createFsaSource } from "./fsa"
import { createWebkitSource } from "./webkit"

/** Build the right BackupSource for whichever input the UI obtained. */
export function createBackupSource(
  input: FileSystemDirectoryHandle | FileList | File[],
): BackupSource {
  if (typeof FileSystemDirectoryHandle !== "undefined" &&
      input instanceof FileSystemDirectoryHandle) {
    return createFsaSource(input)
  }
  return createWebkitSource(input as FileList | File[])
}
