// Canonical SQL for the app. The Core Data epoch offset 978307200 is the number
// of seconds between 1970-01-01 and 2001-01-01 UTC. 'localtime' deliberately
// uses the running machine's timezone — correct for a local desktop tool.

const CD = "978307200"

/**
 * Locate WhatsApp's ChatStorage.sqlite inside Manifest.db.
 * - flags = 1 excludes directory rows.
 * - LIKE '%net.whatsapp%' avoids unrelated apps that merely contain "whatsapp".
 * - ORDER BY length(domain) prefers the canonical "...WhatsApp.shared" group
 *   over longer Business/clone domains; we take the first match.
 */
export const SQL_FIND_CHATSTORAGE = `
  SELECT fileID, domain, relativePath, flags
  FROM Files
  WHERE relativePath = 'ChatStorage.sqlite'
    AND domain LIKE '%net.whatsapp%'
    AND flags = 1
  ORDER BY length(domain) ASC
  LIMIT 5;
`

/** Days index: one bucket per local day with its message count, newest first. */
export const SQL_DAYS = `
  SELECT date(ZMESSAGEDATE + ${CD}, 'unixepoch', 'localtime') AS dia,
         COUNT(*) AS total
  FROM ZWAMESSAGE
  WHERE ZMESSAGEDATE IS NOT NULL
  GROUP BY dia
  ORDER BY dia DESC;
`

/** All messages of one local day (? = 'YYYY-MM-DD'), across every conversation. */
export const SQL_DAY = `
  SELECT m.Z_PK AS pk,
         datetime(m.ZMESSAGEDATE + ${CD}, 'unixepoch', 'localtime') AS ts,
         CAST(m.ZMESSAGEDATE + ${CD} AS INTEGER) AS unix,
         s.ZPARTNERNAME AS conversa,
         s.ZSESSIONTYPE AS sessionType,
         m.ZISFROMME AS fromMe,
         m.ZTEXT AS corpo,
         m.ZMESSAGETYPE AS tipo
  FROM ZWAMESSAGE m
  JOIN ZWACHATSESSION s ON m.ZCHATSESSION = s.Z_PK
  WHERE m.ZMESSAGEDATE IS NOT NULL
    AND date(m.ZMESSAGEDATE + ${CD}, 'unixepoch', 'localtime') = ?
  ORDER BY m.ZMESSAGEDATE ASC, m.Z_PK ASC;
`

/** Full-text-ish search over message bodies. ? = an escaped LIKE pattern. */
export const SQL_SEARCH = `
  SELECT m.Z_PK AS pk,
         datetime(m.ZMESSAGEDATE + ${CD}, 'unixepoch', 'localtime') AS ts,
         date(m.ZMESSAGEDATE + ${CD}, 'unixepoch', 'localtime') AS dia,
         s.ZPARTNERNAME AS conversa,
         m.ZISFROMME AS fromMe,
         m.ZTEXT AS corpo
  FROM ZWAMESSAGE m
  JOIN ZWACHATSESSION s ON m.ZCHATSESSION = s.Z_PK
  WHERE m.ZMESSAGEDATE IS NOT NULL
    AND m.ZTEXT IS NOT NULL
    AND m.ZTEXT LIKE ? ESCAPE '\\'
  ORDER BY m.ZMESSAGEDATE DESC
  LIMIT 500;
`

/** Aggregate stats in a single round-trip. */
export const SQL_STATS = `
  SELECT
    COUNT(*) AS totalMessages,
    COUNT(DISTINCT date(ZMESSAGEDATE + ${CD}, 'unixepoch', 'localtime')) AS totalDays,
    COUNT(DISTINCT ZCHATSESSION) AS totalConversations,
    MIN(date(ZMESSAGEDATE + ${CD}, 'unixepoch', 'localtime')) AS firstDay,
    MAX(date(ZMESSAGEDATE + ${CD}, 'unixepoch', 'localtime')) AS lastDay
  FROM ZWAMESSAGE
  WHERE ZMESSAGEDATE IS NOT NULL;
`

/**
 * Escape a user search term so literal % and _ are not treated as wildcards,
 * then wrap in %...% for a substring match. Pairs with `ESCAPE '\\'` above.
 */
export function buildLike(term: string): string {
  const esc = term.replace(/[\\%_]/g, (c) => "\\" + c)
  return `%${esc}%`
}
