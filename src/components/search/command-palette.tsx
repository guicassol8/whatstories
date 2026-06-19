import { useMemo, useState } from "react"
import { useNavigate } from "@tanstack/react-router"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { useSearch } from "@/hooks/use-db"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { formatDayMedium, formatTime } from "@/lib/format"
import type { SearchResult } from "@/db/types"

function groupByDay(results: SearchResult[]): [string, SearchResult[]][] {
  const groups = new Map<string, SearchResult[]>()
  for (const r of results) {
    const arr = groups.get(r.dia)
    if (arr) arr.push(r)
    else groups.set(r.dia, [r])
  }
  return Array.from(groups.entries())
}

export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [term, setTerm] = useState("")
  const debounced = useDebouncedValue(term, 250)
  const navigate = useNavigate()
  const { data, isFetching } = useSearch(debounced)

  const groups = useMemo(() => groupByDay(data ?? []), [data])
  const hasQuery = debounced.trim().length >= 2

  function go(result: SearchResult) {
    onOpenChange(false)
    setTerm("")
    navigate({ to: "/days/$date", params: { date: result.dia } })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden p-0" showCloseButton={false}>
        <DialogTitle className="sr-only">Buscar mensagens</DialogTitle>
        <Command shouldFilter={false} className="[&_[cmdk-input-wrapper]]:border-b">
          <CommandInput
            value={term}
            onValueChange={setTerm}
            placeholder="Buscar em todas as conversas…"
          />
          <CommandList>
            {!hasQuery && (
              <CommandEmpty>Digite ao menos 2 caracteres para buscar.</CommandEmpty>
            )}
            {hasQuery && !isFetching && (data?.length ?? 0) === 0 && (
              <CommandEmpty>Nenhum resultado.</CommandEmpty>
            )}
            {groups.map(([dia, items]) => (
              <CommandGroup key={dia} heading={formatDayMedium(dia)}>
                {items.map((r) => (
                  <CommandItem
                    key={r.pk}
                    value={`${r.pk}`}
                    onSelect={() => go(r)}
                    className="flex flex-col items-start gap-0.5"
                  >
                    <div className="flex w-full items-center gap-2 text-xs text-muted-foreground">
                      <span className="truncate font-medium text-foreground">
                        {r.conversa ?? "Conversa"}
                      </span>
                      <span className="ml-auto shrink-0">{formatTime(r.ts)}</span>
                    </div>
                    <span className="line-clamp-1 text-sm">
                      {r.fromMe ? "Você: " : ""}
                      {r.corpo}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
            {data && data.length >= 500 && (
              <p className="px-3 py-2 text-center text-xs text-muted-foreground">
                Mostrando os primeiros 500 resultados. Refine a busca.
              </p>
            )}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
