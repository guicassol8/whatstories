import { useMemo, useState } from "react"
import { Link } from "@tanstack/react-router"
import { motion } from "motion/react"
import { CalendarDays, ChevronRight } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { useDays } from "@/hooks/use-db"
import { formatCount, formatDayFull } from "@/lib/format"
import type { Day } from "@/db/types"

function matches(day: Day, query: string): boolean {
  if (!query) return true
  const q = query.toLowerCase()
  return day.dia.includes(q) || formatDayFull(day.dia).toLowerCase().includes(q)
}

export function DayList() {
  const { data, isPending } = useDays()
  const [filter, setFilter] = useState("")

  const days = useMemo(
    () => (data ?? []).filter((d) => matches(d, filter)),
    [data, filter],
  )

  const total = data?.length ?? 0

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <CalendarDays className="size-5 text-primary" />
          <h1 className="text-xl font-semibold tracking-tight">Coleção de dias</h1>
          {!isPending && (
            <Badge variant="secondary" className="ml-auto">
              {total.toLocaleString("pt-BR")} dias
            </Badge>
          )}
        </div>
        <Input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filtrar por data… (ex.: 2023-12 ou dezembro)"
        />
      </div>

      {isPending ? (
        <div className="space-y-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : days.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">
          {total === 0
            ? "Nenhuma mensagem encontrada neste backup."
            : "Nenhum dia corresponde ao filtro."}
        </p>
      ) : (
        <ul className="space-y-2">
          {days.map((day, i) => (
            <motion.li
              key={day.dia}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: Math.min(i * 0.01, 0.3) }}
            >
              <Link
                to="/days/$date"
                params={{ date: day.dia }}
                className="flex items-center gap-3 rounded-lg border bg-card px-4 py-3 transition-colors hover:bg-accent"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium capitalize">
                    {formatDayFull(day.dia)}
                  </p>
                  <p className="text-xs text-muted-foreground">{day.dia}</p>
                </div>
                <Badge variant="secondary">{formatCount(day.total)}</Badge>
                <ChevronRight className="size-4 text-muted-foreground" />
              </Link>
            </motion.li>
          ))}
        </ul>
      )}
    </div>
  )
}
