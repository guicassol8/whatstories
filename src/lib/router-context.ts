import type { QueryClient } from "@tanstack/react-query"
import type { BackupStatus } from "@/lib/backup"

export interface RouterContext {
  queryClient: QueryClient
  /** Synchronous snapshot of backup readiness, for route guards. */
  getDbStatus: () => BackupStatus
}
