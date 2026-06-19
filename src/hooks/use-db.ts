import { useQuery } from "@tanstack/react-query"
import { db } from "@/db/worker-client"
import { qk } from "@/lib/query-keys"
import { useBackupStatus } from "./use-backup"

function useReady(): boolean {
  return useBackupStatus().kind === "loaded"
}

export function useDays() {
  const ready = useReady()
  return useQuery({
    queryKey: qk.days,
    queryFn: () => db.getDays(),
    enabled: ready,
  })
}

export function useDay(date: string) {
  const ready = useReady()
  return useQuery({
    queryKey: qk.day(date),
    queryFn: () => db.getDay(date),
    enabled: ready && !!date,
  })
}

export function useSearch(term: string) {
  const ready = useReady()
  const t = term.trim()
  return useQuery({
    queryKey: qk.search(t),
    queryFn: () => db.search(t),
    // Avoid LIKE '%%' full scans on a single character.
    enabled: ready && t.length >= 2,
  })
}

export function useStats() {
  const ready = useReady()
  return useQuery({
    queryKey: qk.stats,
    queryFn: () => db.getStats(),
    enabled: ready,
  })
}
