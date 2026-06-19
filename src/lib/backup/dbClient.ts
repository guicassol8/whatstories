import { db, transfer } from "@/db/worker-client"
import type { DbStats } from "@/db/types"
import { BackupError, type BackupErrorCode } from "./errors"
import { createFsaSource } from "./fsa"
import { pickBackupDirectory, pickChatStorageFile } from "./fsa"
import { createWebkitSource } from "./webkit"
import type { BackupSource } from "./types"

export type BackupStatus =
  | { kind: "idle" }
  | {
      kind: "loading"
      step: "opening" | "reading-manifest" | "indexing" | "loading-chatstorage"
    }
  | { kind: "loaded"; stats: DbStats }
  | { kind: "error"; code: BackupErrorCode }

type Listener = () => void

let status: BackupStatus = { kind: "idle" }
const listeners = new Set<Listener>()

function setStatus(next: BackupStatus): void {
  status = next
  for (const l of listeners) l()
}

function fail(code: BackupErrorCode): never {
  throw new BackupError(code)
}

async function loadFromSource(source: BackupSource): Promise<void> {
  setStatus({ kind: "loading", step: "reading-manifest" })

  if (!(await source.has("Manifest.db"))) fail("ManifestMissing")
  const manifestBytes = await source.getBytes("Manifest.db")

  const find = await db.findChatStorageFileId(transfer(manifestBytes))
  if (!find.ok) {
    fail(
      find.reason === "whatsapp-not-found"
        ? "WhatsAppNotFound"
        : "ManifestUnreadableOrEncrypted",
    )
  }

  const fileID = find.fileID
  const path = `${fileID.slice(0, 2)}/${fileID}`

  setStatus({ kind: "loading", step: "loading-chatstorage" })
  if (!(await source.has(path))) fail("ChatStorageMissing")
  const csBytes = await source.getBytes(path)

  const loaded = await db.load(transfer(csBytes))
  if (!loaded.ok) {
    fail(loaded.reason === "too-large" ? "ChatStorageTooLarge" : "Unknown")
  }

  setStatus({ kind: "loaded", stats: loaded.stats })
}

async function run(source: BackupSource): Promise<void> {
  try {
    await loadFromSource(source)
  } catch (e) {
    const code = e instanceof BackupError ? e.code : "Unknown"
    setStatus({ kind: "error", code })
  }
}

/** Load an already-extracted ChatStorage.sqlite directly, skipping Manifest. */
async function runBytes(getBytes: () => Promise<ArrayBuffer>): Promise<void> {
  try {
    const bytes = await getBytes()
    setStatus({ kind: "loading", step: "loading-chatstorage" })
    const loaded = await db.load(transfer(bytes))
    if (!loaded.ok) {
      fail(loaded.reason === "too-large" ? "ChatStorageTooLarge" : "Unknown")
    }
    setStatus({ kind: "loaded", stats: loaded.stats })
  } catch (e) {
    const code = e instanceof BackupError ? e.code : "Unknown"
    setStatus({ kind: "error", code })
  }
}

export const backupClient = {
  subscribe(listener: Listener): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },

  getStatus(): BackupStatus {
    return status
  },

  async selectViaFSA(): Promise<void> {
    setStatus({ kind: "loading", step: "opening" })
    let handle: FileSystemDirectoryHandle
    try {
      handle = await pickBackupDirectory()
    } catch (e) {
      // User dismissed the picker — return quietly to idle, not an error screen.
      if (e instanceof DOMException && e.name === "AbortError") {
        setStatus({ kind: "idle" })
        return
      }
      setStatus({ kind: "error", code: "Unknown" })
      return
    }
    await run(createFsaSource(handle))
  },

  async selectViaInput(files: FileList | File[]): Promise<void> {
    setStatus({ kind: "loading", step: "indexing" })
    await run(createWebkitSource(files))
  },

  async selectChatStorageFile(): Promise<void> {
    setStatus({ kind: "loading", step: "opening" })
    let file: File
    try {
      file = await pickChatStorageFile()
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") {
        setStatus({ kind: "idle" })
        return
      }
      setStatus({ kind: "error", code: "Unknown" })
      return
    }
    await runBytes(() => file.arrayBuffer())
  },

  async selectChatStorageFromFile(file: File): Promise<void> {
    await runBytes(() => file.arrayBuffer())
  },

  async reset(): Promise<void> {
    await db.dispose()
    setStatus({ kind: "idle" })
  },
}
