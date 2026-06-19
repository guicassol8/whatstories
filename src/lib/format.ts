// pt-BR formatting helpers. Day strings are 'YYYY-MM-DD' (local); timestamps are
// 'YYYY-MM-DD HH:MM:SS' (local) as produced by SQLite's datetime(...,'localtime').

const fullDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "full" })
const shortDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium" })
const shortTime = new Intl.DateTimeFormat("pt-BR", { timeStyle: "short" })

/** Parse 'YYYY-MM-DD' as a LOCAL date (avoids the UTC-midnight off-by-one). */
function parseLocalDay(dia: string): Date {
  const [y, m, d] = dia.split("-").map(Number)
  return new Date(y, (m ?? 1) - 1, d ?? 1)
}

/** Parse 'YYYY-MM-DD HH:MM:SS' (local, no zone) into a local Date. */
function parseLocalTimestamp(ts: string): Date {
  return new Date(ts.replace(" ", "T"))
}

export function formatDayFull(dia: string): string {
  return fullDate.format(parseLocalDay(dia))
}

export function formatDayMedium(dia: string): string {
  return shortDate.format(parseLocalDay(dia))
}

export function formatTime(ts: string): string {
  return shortTime.format(parseLocalTimestamp(ts))
}

export function formatCount(n: number): string {
  return n === 1 ? "1 mensagem" : `${n.toLocaleString("pt-BR")} mensagens`
}
