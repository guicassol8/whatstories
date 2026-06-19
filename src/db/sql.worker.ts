import * as Comlink from "comlink"
import initSqlJs, { type Database, type SqlJsStatic } from "sql.js"
// Vite emits a hashed, locally-served URL for the wasm asset. Never a CDN.
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url"
import {
  SQL_DAYS,
  SQL_DAY,
  SQL_SEARCH,
  SQL_STATS,
  SQL_FIND_CHATSTORAGE,
  buildLike,
} from "./queries"
import type {
  Day,
  DayMessage,
  DbStats,
  FindResult,
  LoadResult,
  SearchResult,
  WorkerApi,
} from "./types"

let SQL: SqlJsStatic | null = null
let db: Database | null = null // the singleton, owned here

async function sqljs(): Promise<SqlJsStatic> {
  if (!SQL) SQL = await initSqlJs({ locateFile: () => wasmUrl })
  return SQL
}

function requireDb(): Database {
  if (!db) throw new Error("NO_DB_LOADED")
  return db
}

/** Run a parameterized query and map each row to a typed object. */
function runPrepared<T>(database: Database, sql: string, params: unknown[]): T[] {
  const stmt = database.prepare(sql)
  try {
    stmt.bind(params as never)
    const out: T[] = []
    while (stmt.step()) out.push(stmt.getAsObject() as unknown as T)
    return out
  } finally {
    stmt.free()
  }
}

function num(v: unknown): number {
  return typeof v === "number" ? v : Number(v)
}

function statsFrom(database: Database): DbStats {
  const res = database.exec(SQL_STATS)
  const row = res[0]?.values[0] ?? []
  return {
    totalMessages: num(row[0]),
    totalDays: num(row[1]),
    totalConversations: num(row[2]),
    firstDay: (row[3] as string | null) ?? null,
    lastDay: (row[4] as string | null) ?? null,
  }
}

const api: WorkerApi = {
  async findChatStorageFileId(manifestBuffer): Promise<FindResult> {
    const S = await sqljs()
    let manifest: Database
    try {
      // An encrypted backup ciphers Manifest.db itself, so it is not valid
      // SQLite and the constructor (or first query) throws.
      manifest = new S.Database(new Uint8Array(manifestBuffer))
    } catch {
      return { ok: false, reason: "manifest-unreadable" }
    }
    try {
      const res = manifest.exec(SQL_FIND_CHATSTORAGE)
      const rows = res[0]?.values ?? []
      for (const row of rows) {
        const fileID = row[0]
        if (typeof fileID === "string" && /^[0-9a-f]{40}$/i.test(fileID)) {
          return { ok: true, fileID: fileID.toLowerCase() }
        }
      }
      return { ok: false, reason: "whatsapp-not-found" }
    } catch {
      return { ok: false, reason: "manifest-unreadable" }
    } finally {
      manifest.close()
    }
  },

  async load(chatStorageBuffer): Promise<LoadResult> {
    const S = await sqljs()
    db?.close()
    db = null
    try {
      const next = new S.Database(new Uint8Array(chatStorageBuffer))
      // Touch the schema so a non-ChatStorage / corrupt DB fails here.
      const stats = statsFrom(next)
      db = next
      return { ok: true, stats }
    } catch (e) {
      const msg = e instanceof Error ? `${e.name} ${e.message}` : String(e)
      const tooLarge =
        e instanceof RangeError || /memory|alloc|out of/i.test(msg)
      return { ok: false, reason: tooLarge ? "too-large" : "unreadable" }
    }
  },

  isLoaded(): boolean {
    return db != null
  },

  getDays(): Day[] {
    const res = requireDb().exec(SQL_DAYS)
    const rows = res[0]?.values ?? []
    return rows.map((r) => ({ dia: String(r[0]), total: num(r[1]) }))
  },

  getDay(date): DayMessage[] {
    return runPrepared<DayMessage>(requireDb(), SQL_DAY, [date])
  },

  search(term): SearchResult[] {
    return runPrepared<SearchResult>(requireDb(), SQL_SEARCH, [buildLike(term)])
  },

  getStats(): DbStats {
    return statsFrom(requireDb())
  },

  dispose(): void {
    db?.close()
    db = null
  },
}

Comlink.expose(api)
