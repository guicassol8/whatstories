import { Link, useNavigate } from "@tanstack/react-router"
import { MessageSquareText, RotateCcw, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ThemeToggle } from "./theme-toggle"
import { useBackup } from "@/hooks/use-backup"

export function AppHeader({ onOpenSearch }: { onOpenSearch: () => void }) {
  const { isLoaded, reset } = useBackup()
  const navigate = useNavigate()

  async function handleReset() {
    await reset()
    navigate({ to: "/" })
  }

  return (
    <header className="sticky top-0 z-30 border-b bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-3xl items-center gap-2 px-4">
        <Link
          to={isLoaded ? "/days" : "/"}
          className="flex items-center gap-2 font-semibold tracking-tight"
        >
          <MessageSquareText className="size-5 text-primary" />
          whatstories
        </Link>

        <div className="ml-auto flex items-center gap-1">
          {isLoaded && (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={onOpenSearch}
                className="gap-2 text-muted-foreground"
              >
                <Search className="size-4" />
                <span className="hidden sm:inline">Buscar</span>
                <kbd className="hidden rounded border bg-muted px-1.5 text-[10px] sm:inline">
                  ⌘K
                </kbd>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleReset}
                className="gap-2"
                title="Trocar backup"
              >
                <RotateCcw className="size-4" />
                <span className="hidden sm:inline">Trocar backup</span>
              </Button>
            </>
          )}
          <ThemeToggle />
        </div>
      </div>
    </header>
  )
}
