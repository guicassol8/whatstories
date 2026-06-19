// Shared types for the SQLite worker layer and its consumers.

/** One row of the days index: a local-day bucket and its message count. */
export interface Day {
  /** 'YYYY-MM-DD' in the running machine's local timezone. */
  dia: string
  total: number
}

/** One message in a day view. Flat and ordered by true timestamp. */
export interface DayMessage {
  /** ZWAMESSAGE.Z_PK — stable React key. */
  pk: number
  /** 'YYYY-MM-DD HH:MM:SS' local time. */
  ts: string
  /** Epoch seconds, for client-side section logic if needed. */
  unix: number
  /** ZWACHATSESSION.ZPARTNERNAME (contact or group subject). May be null. */
  conversa: string | null
  /** ZWACHATSESSION.ZSESSIONTYPE (observed; group vs 1:1 — not branched on in v1). */
  sessionType: number | null
  /** ZWAMESSAGE.ZISFROMME. */
  fromMe: 0 | 1
  /** ZWAMESSAGE.ZTEXT; null = media/system message. */
  corpo: string | null
  /** ZWAMESSAGE.ZMESSAGETYPE; surfaced for a future per-type media label. */
  tipo: number | null
}

/** One search hit. Search filters out null ZTEXT, so `corpo` is never null. */
export interface SearchResult {
  pk: number
  ts: string
  /** Local day 'YYYY-MM-DD' for deep-linking to /days/$date. */
  dia: string
  conversa: string | null
  fromMe: 0 | 1
  corpo: string
}

/** Aggregate stats shown on the picker/landing once a DB is loaded. */
export interface DbStats {
  totalMessages: number
  totalDays: number
  totalConversations: number
  firstDay: string | null
  lastDay: string | null
}

/** Result of the Manifest.db lookup, run inside the worker. */
export type FindResult =
  | { ok: true; fileID: string }
  | { ok: false; reason: "manifest-unreadable" | "whatsapp-not-found" }

/** Result of loading the ChatStorage bytes as the singleton Database. */
export type LoadResult =
  | { ok: true; stats: DbStats }
  | { ok: false; reason: "too-large" | "unreadable" }

/**
 * The API surface Comlink exposes from the worker. Every method is async via
 * Comlink; the heavy Database lives only inside the worker.
 */
export interface WorkerApi {
  /** Parse a Manifest.db buffer (transferred in), return the ChatStorage fileID. */
  findChatStorageFileId(manifestBuffer: ArrayBuffer): Promise<FindResult>
  /** Load ChatStorage bytes (transferred in) as the singleton Database. */
  load(chatStorageBuffer: ArrayBuffer): Promise<LoadResult>
  isLoaded(): boolean
  getDays(): Day[]
  getDay(date: string): DayMessage[]
  search(term: string): SearchResult[]
  getStats(): DbStats
  /** Free WASM memory and drop the singleton (when switching backups). */
  dispose(): void
}
