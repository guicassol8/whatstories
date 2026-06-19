import { useSyncExternalStore } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { backupClient, type BackupStatus } from "@/lib/backup"

/** Subscribe to the global backup/DB readiness status. */
export function useBackupStatus(): BackupStatus {
  return useSyncExternalStore(backupClient.subscribe, backupClient.getStatus)
}

/** Status plus the selection actions, with Query cache reset wired in. */
export function useBackup() {
  const status = useBackupStatus()
  const queryClient = useQueryClient()

  return {
    status,
    isLoaded: status.kind === "loaded",
    async selectViaFSA() {
      queryClient.clear()
      await backupClient.selectViaFSA()
    },
    async selectViaInput(files: FileList | File[]) {
      queryClient.clear()
      await backupClient.selectViaInput(files)
    },
    async selectChatStorageFile() {
      queryClient.clear()
      await backupClient.selectChatStorageFile()
    },
    async selectChatStorageFromFile(file: File) {
      queryClient.clear()
      await backupClient.selectChatStorageFromFile(file)
    },
    async reset() {
      await backupClient.reset()
      queryClient.clear()
    },
  }
}
