import { useEffect, useState } from "react"
import { Link, useNavigate } from "@tanstack/react-router"
import { Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { useSearch as useSearchQuery } from "@/hooks/use-db"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { formatDayMedium, formatTime } from "@/lib/format"

export function SearchPage({ initialQuery }: { initialQuery: string }) {
  const [term, setTerm] = useState(initialQuery)
  const debounced = useDebouncedValue(term, 250)
  const navigate = useNavigate()
  const { data, isFetching } = useSearchQuery(debounced)

  // Keep the URL ?q= in sync for deep-linkable searches.
  useEffect(() => {
    navigate({
      to: "/search",
      search: debounced ? { q: debounced } : {},
      replace: true,
    })
  }, [debounced, navigate])

  const hasQuery = debounced.trim().length >= 2

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Search className="size-5 text-primary" />
          <h1 className="text-xl font-semibold tracking-tight">Buscar</h1>
        </div>
        <Input
          autoFocus
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="Buscar em todas as conversas…"
        />
      </div>

      {!hasQuery ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          Digite ao menos 2 caracteres para buscar.
        </p>
      ) : isFetching ? (
        <p className="py-12 text-center text-sm text-muted-foreground">Buscando…</p>
      ) : (data?.length ?? 0) === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          Nenhum resultado.
        </p>
      ) : (
        <ul className="space-y-2">
          {data!.map((r) => (
            <li key={r.pk}>
              <Link
                to="/days/$date"
                params={{ date: r.dia }}
                className="block rounded-lg border bg-card px-4 py-3 transition-colors hover:bg-accent"
              >
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="truncate font-medium text-foreground">
                    {r.conversa ?? "Conversa"}
                  </span>
                  <Badge variant="outline" className="ml-auto shrink-0 font-normal">
                    {formatDayMedium(r.dia)} · {formatTime(r.ts)}
                  </Badge>
                </div>
                <p className="mt-1 line-clamp-2 text-sm">
                  {r.fromMe ? "Você: " : ""}
                  {r.corpo}
                </p>
              </Link>
            </li>
          ))}
          {data && data.length >= 500 && (
            <li className="py-2 text-center text-xs text-muted-foreground">
              Mostrando os primeiros 500 resultados. Refine a busca.
            </li>
          )}
        </ul>
      )}
    </div>
  )
}
