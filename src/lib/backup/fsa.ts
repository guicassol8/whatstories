import type { BackupSource } from "./types"

/**
 * Open the directory picker. MUST be called synchronously inside a user-gesture
 * (click) handler, or the browser rejects it. The user picks the <UDID>/ folder
 * (the one containing Manifest.db).
 */
export async function pickBackupDirectory(): Promise<FileSystemDirectoryHandle> {
  if (!window.showDirectoryPicker) {
    throw new Error("File System Access API unavailable")
  }
  return window.showDirectoryPicker({ id: "whatstories-backup", mode: "read" })
}

/**
 * Open a single ChatStorage.sqlite already extracted from a backup. Like the
 * directory picker, must be called inside a user-gesture handler.
 */
export async function pickChatStorageFile(): Promise<File> {
  if (!window.showOpenFilePicker) {
    throw new Error("File System Access API unavailable")
  }
  const [handle] = await window.showOpenFilePicker({
    id: "whatstories-chatstorage",
    multiple: false,
    types: [
      {
        description: "WhatsApp ChatStorage",
        accept: { "application/x-sqlite3": [".sqlite", ".db"] },
      },
    ],
  })
  return handle.getFile()
}

async function resolveFileHandle(
  root: FileSystemDirectoryHandle,
  relativePath: string,
): Promise<FileSystemFileHandle | null> {
  const parts = relativePath.split("/").filter(Boolean)
  if (parts.length === 0) return null
  let dir = root
  try {
    for (let i = 0; i < parts.length - 1; i++) {
      dir = await dir.getDirectoryHandle(parts[i])
    }
    return await dir.getFileHandle(parts[parts.length - 1])
  } catch (e) {
    if (e instanceof DOMException && e.name === "NotFoundError") return null
    throw e
  }
}

/** Lazy BackupSource over an FSA directory handle — reads only files requested. */
export function createFsaSource(root: FileSystemDirectoryHandle): BackupSource {
  return {
    kind: "fsa",
    async has(relativePath) {
      return (await resolveFileHandle(root, relativePath)) !== null
    },
    async getBytes(relativePath) {
      const handle = await resolveFileHandle(root, relativePath)
      if (!handle) throw new Error(`Not found: ${relativePath}`)
      const file = await handle.getFile()
      return file.arrayBuffer()
    },
  }
}
