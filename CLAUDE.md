# CLAUDE.md

Guidance for working in this repo. Keep it current when architecture or conventions change.

## What this is

**whatstories** — a 100% client-side React SPA that runs locally and reads an **unencrypted
iOS backup** to build a "daily collection" of WhatsApp messages: pick a day, see every message
exchanged that day across all conversations, plus search.

**Hard constraint: there is NO backend and nothing leaves the machine.** All parsing happens in
the browser via the File System Access API + `sql.js` (SQLite WASM) in a Web Worker. Do not add
network calls, telemetry, analytics, or CDN-loaded assets. The wasm is bundled locally on purpose.

Backup acquisition (running `libimobiledevice`) is a separate terminal step, not part of the app —
see [scripts/backup-iphone.sh](scripts/backup-iphone.sh). The app only consumes the resulting folder.

## Commands

```bash
npm run dev            # dev server (localhost = secure context, required for FSA)
npm run build          # tsr generate (prebuild) -> tsc -b -> vite build
npm run typecheck      # tsc -b
npm run lint           # eslint
npm run verify:queries # run the real SQL constants against seeded SQLite DBs (Node, type-stripped)
npm run backup         # generate an unencrypted iPhone backup via libimobiledevice
```

Always run `npm run typecheck` and `npm run verify:queries` after touching the DB/query layer.

## Architecture & data flow

Three state systems, never mixed:
1. **The loaded SQLite DB** — hundreds of MB, lives ONLY inside the Web Worker as a module
   singleton. Never in React state, never in the Query cache.
2. **Query results** (days/day/search/stats) — small serializable rows, cached by TanStack Query.
3. **Navigation** — TanStack Router (file-based).

Selection flow (all orchestrated by [src/lib/backup/dbClient.ts](src/lib/backup/dbClient.ts) on the
main thread):
```
click -> showDirectoryPicker() (FSA) or <input webkitdirectory> (fallback)
      -> read Manifest.db bytes -> worker.findChatStorageFileId() (parse runs IN the worker)
      -> read <2hex>/<fileID> bytes -> worker.load()  (ArrayBuffers transferred, zero-copy)
      -> status 'loaded' -> navigate('/days')
```
Query hooks ([src/hooks/use-db.ts](src/hooks/use-db.ts)) call the Comlink proxy
([src/db/worker-client.ts](src/db/worker-client.ts)); they are gated on `status === 'loaded'`.

### Key directories
- `src/lib/backup/` — `BackupSource` abstraction (FSA lazy / webkitdirectory eager), error taxonomy
  (`BackupError` + pt-BR `userMessage`), and the `dbClient` singleton (status store + select/reset).
- `src/db/` — `sql.worker.ts` (owns the Database, runs all SQL), `worker-client.ts` (Comlink wrap),
  `queries.ts` (**canonical SQL** — edit here, nowhere else), `types.ts`.
- `src/routes/` — file-based routes; `/days` subtree is guarded by `beforeLoad` reading the
  synchronous `getDbStatus()` injected into the router context.
- `src/components/` — `ui/` is shadcn-generated (don't hand-edit); the rest is app UI.

## Conventions & gotchas (the things that bite)

- **`sql.js` is CJS/UMD.** Vite must pre-bundle it: `optimizeDeps.include: ['sql.js']`. Never
  `exclude` it — that breaks `import initSqlJs from 'sql.js'`. The wasm is handled separately via
  `import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url'` + `locateFile: () => wasmUrl`.
- **Manifest.db is parsed inside the worker**, not the main thread (one WASM runtime). The main
  thread only does directory traversal + byte reads.
- **Core Data timestamps**: `unix = ZMESSAGEDATE + 978307200`. Always add `WHERE ZMESSAGEDATE IS
  NOT NULL` (NULL dates produce a bogus day bucket) and order by `ZMESSAGEDATE ASC, Z_PK ASC`.
- **`localtime`** in SQL is intentional — buckets by the running machine's timezone.
- **Transferring an ArrayBuffer neuters it** on the main thread; read once, transfer once.
- **FSA requires a user gesture and Chromium.** `showDirectoryPicker` must be called synchronously
  in a click handler. Non-Chromium browsers fall back to `<input webkitdirectory>` (eager — only the
  two needed files are indexed, see the `KEEP` regex in `webkit.ts`).
- **Media / system messages**: `ZTEXT` is null → UI renders `<mídia>`. The worker returns null
  as-is; mapping is UI-side only.
- **Query options**: `staleTime`/`gcTime: Infinity`, `retry: false` — the backup is an immutable
  session snapshot. `reset()` ("Trocar backup") is the only invalidator (`queryClient.clear()`).
- **`src/routeTree.gen.ts` is generated** by the TanStack Router plugin (gitignored). Never edit it;
  it's regenerated on `dev`/`build` (and via `tsr generate`).
- **All UI copy is pt-BR.**

### Stack specifics
- **Tailwind v4**: CSS-first, no `tailwind.config.js`. Tokens + the `@custom-variant dark` live in
  `src/index.css`. Dark mode toggles the `.dark` class on `<html>`.
- **shadcn/ui** (new-york, neutral) uses the unified `radix-ui` package (`import { Slot } from
  "radix-ui"`), not `@radix-ui/react-*`.
- **React 19**: prefer `use(Context)` and `<Context value=...>` (no `.Provider`).
- **TS** has `verbatimModuleSyntax` + `erasableSyntaxOnly`: use `import type` for type-only imports,
  no enums/namespaces, no unused locals/params.
- **Motion**: import from `motion/react` (package is `motion`).
