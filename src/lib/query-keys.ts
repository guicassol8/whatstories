export const qk = {
  days: ["days"] as const,
  day: (date: string) => ["day", date] as const,
  search: (term: string) => ["search", term] as const,
  stats: ["stats"] as const,
}
