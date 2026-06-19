// Standalone verification of the real query constants against seeded SQLite DBs.
// Run with: node scripts/verify-queries.ts  (Node strips the TS types natively)
import initSqlJs from "sql.js"
import {
  SQL_FIND_CHATSTORAGE,
  SQL_DAYS,
  SQL_DAY,
  SQL_SEARCH,
  SQL_STATS,
  buildLike,
} from "../src/db/queries.ts"

const CORE_DATA_OFFSET = 978307200
/** Core Data seconds for a given local Y/M/D H:M. */
function cd(y: number, mo: number, d: number, h: number, mi: number): number {
  return Math.floor(new Date(y, mo - 1, d, h, mi, 0).getTime() / 1000) - CORE_DATA_OFFSET
}

const FILE_CANON = "7e".padEnd(40, "a") // 40 hex
const FILE_SMB = "9f".padEnd(40, "b")

let pass = 0
let fail = 0
function check(name: string, cond: boolean, detail?: unknown) {
  if (cond) {
    pass++
    console.log(`  ok  ${name}`)
  } else {
    fail++
    console.log(`FAIL  ${name}`, detail ?? "")
  }
}

const SQL = await initSqlJs()

// --- Manifest.db ------------------------------------------------------------
const manifest = new SQL.Database()
manifest.run(
  `CREATE TABLE Files (fileID TEXT, domain TEXT, relativePath TEXT, flags INTEGER);`,
)
manifest.run(
  `INSERT INTO Files VALUES
    (?, 'AppDomainGroup-group.net.whatsapp.WhatsApp.shared', 'ChatStorage.sqlite', 1),
    (?, 'AppDomainGroup-group.net.whatsapp.WhatsAppSMB.shared', 'ChatStorage.sqlite', 1),
    ('deadbeef', 'AppDomainGroup-group.net.whatsapp.WhatsApp.shared', 'ChatStorage.sqlite', 2),
    ('cccc', 'AppDomain-com.other.app', 'ChatStorage.sqlite', 1);`,
  [FILE_CANON, FILE_SMB],
)
const found = manifest.exec(SQL_FIND_CHATSTORAGE)
const foundId = found[0]?.values[0]?.[0]
check("lookup returns canonical (shortest whatsapp domain, flags=1)", foundId === FILE_CANON, foundId)

// --- ChatStorage.sqlite -----------------------------------------------------
const chat = new SQL.Database()
chat.run(`
  CREATE TABLE ZWACHATSESSION (Z_PK INTEGER PRIMARY KEY, ZPARTNERNAME TEXT, ZCONTACTJID TEXT, ZSESSIONTYPE INTEGER);
  CREATE TABLE ZWAMESSAGE (Z_PK INTEGER PRIMARY KEY, ZTEXT TEXT, ZMESSAGEDATE REAL, ZISFROMME INTEGER, ZCHATSESSION INTEGER, ZMESSAGETYPE INTEGER);
  INSERT INTO ZWACHATSESSION VALUES (1, 'Alice', '111@s.whatsapp.net', 0), (2, 'Grupo X', '222@g.us', 1);
`)
chat.run(`INSERT INTO ZWAMESSAGE (ZTEXT, ZMESSAGEDATE, ZISFROMME, ZCHATSESSION, ZMESSAGETYPE) VALUES (?,?,?,?,?)`, [
  "Olá mundo", cd(2023, 12, 25, 10, 0), 0, 1, 0,
])
chat.run(`INSERT INTO ZWAMESSAGE (ZTEXT, ZMESSAGEDATE, ZISFROMME, ZCHATSESSION, ZMESSAGETYPE) VALUES (?,?,?,?,?)`, [
  "Oi Alice", cd(2023, 12, 25, 10, 5), 1, 1, 0,
])
chat.run(`INSERT INTO ZWAMESSAGE (ZTEXT, ZMESSAGEDATE, ZISFROMME, ZCHATSESSION, ZMESSAGETYPE) VALUES (?,?,?,?,?)`, [
  null, cd(2023, 12, 25, 11, 0), 0, 2, 1, // media (null text) in Grupo X
])
chat.run(`INSERT INTO ZWAMESSAGE (ZTEXT, ZMESSAGEDATE, ZISFROMME, ZCHATSESSION, ZMESSAGETYPE) VALUES (?,?,?,?,?)`, [
  "100% certeza", cd(2023, 12, 25, 12, 0), 0, 1, 0,
])
chat.run(`INSERT INTO ZWAMESSAGE (ZTEXT, ZMESSAGEDATE, ZISFROMME, ZCHATSESSION, ZMESSAGETYPE) VALUES (?,?,?,?,?)`, [
  "bom dia", cd(2023, 12, 26, 9, 0), 0, 1, 0,
])
// Row with NULL date — must be excluded everywhere.
chat.run(`INSERT INTO ZWAMESSAGE (ZTEXT, ZMESSAGEDATE, ZISFROMME, ZCHATSESSION, ZMESSAGETYPE) VALUES (?,?,?,?,?)`, [
  "sem data", null, 0, 1, 0,
])

function rows<T = Record<string, unknown>>(sql: string, params: unknown[] = []): T[] {
  const stmt = chat.prepare(sql)
  stmt.bind(params as never)
  const out: T[] = []
  while (stmt.step()) out.push(stmt.getAsObject() as T)
  stmt.free()
  return out
}

// Days index
const days = rows<{ dia: string; total: number }>(SQL_DAYS)
check("days: two day buckets, NULL-date row excluded", days.length === 2, days)
check("days: ordered desc (26 before 25)", days[0]?.dia === "2023-12-26", days)
check("days: 2023-12-25 has 4 messages", days.find((d) => d.dia === "2023-12-25")?.total === 4, days)
check("days: 2023-12-26 has 1 message", days.find((d) => d.dia === "2023-12-26")?.total === 1, days)

// Day messages
const day = rows<{ pk: number; conversa: string; fromMe: number; corpo: string | null; ts: string }>(
  SQL_DAY,
  ["2023-12-25"],
)
check("day: 4 rows for 2023-12-25", day.length === 4, day.length)
check("day: ordered by time (first is 'Olá mundo')", day[0]?.corpo === "Olá mundo", day[0])
check("day: media row has null corpo", day.some((m) => m.corpo === null), day.map((m) => m.corpo))
check("day: fromMe flag preserved", day.find((m) => m.corpo === "Oi Alice")?.fromMe === 1, day)
check("day: ts is local datetime string", /^2023-12-25 \d\d:\d\d:\d\d$/.test(day[0]?.ts ?? ""), day[0]?.ts)

// Search — plain term
const s1 = rows<{ corpo: string }>(SQL_SEARCH, [buildLike("mundo")])
check("search 'mundo' finds 1", s1.length === 1 && s1[0].corpo === "Olá mundo", s1)

// Search — literal % must be escaped (not a wildcard)
const s2 = rows<{ corpo: string }>(SQL_SEARCH, [buildLike("100%")])
check("search '100%' (escaped %) finds the literal", s2.length === 1 && s2[0].corpo === "100% certeza", s2)

// Escaped % should NOT behave as wildcard: searching "1%a" must find nothing
const s3 = rows(SQL_SEARCH, [buildLike("1%a")])
check("search '1%a' matches nothing (% is literal, not wildcard)", s3.length === 0, s3)

// Search never returns media (null ZTEXT)
const s4 = rows(SQL_SEARCH, [buildLike("certeza")])
check("search excludes null-text rows", s4.length === 1, s4)

// Stats
const stats = chat.exec(SQL_STATS)[0].values[0]
check("stats: 5 messages (null-date excluded)", stats[0] === 5, stats[0])
check("stats: 2 days", stats[1] === 2, stats[1])
check("stats: 2 conversations", stats[2] === 2, stats[2])
check("stats: firstDay 2023-12-25", stats[3] === "2023-12-25", stats[3])
check("stats: lastDay 2023-12-26", stats[4] === "2023-12-26", stats[4])

manifest.close()
chat.close()

console.log(`\n${pass} passed, ${fail} failed`)
if (fail > 0) process.exit(1)
