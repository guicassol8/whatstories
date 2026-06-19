import { useEffect, useState } from "react"
import { Outlet } from "@tanstack/react-router"
import { AppHeader } from "./app-header"
import { CommandPalette } from "@/components/search/command-palette"
import { useBackup } from "@/hooks/use-backup"

export function AppLayout() {
  const { isLoaded } = useBackup()
  const [searchOpen, setSearchOpen] = useState(false)

  useEffect(() => {
    if (!isLoaded) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setSearchOpen((o) => !o)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [isLoaded])

  return (
    <div className="min-h-screen bg-background text-foreground">
      <AppHeader onOpenSearch={() => setSearchOpen(true)} />
      <main className="mx-auto max-w-3xl px-4 py-6">
        <Outlet />
      </main>
      {isLoaded && (
        <CommandPalette open={searchOpen} onOpenChange={setSearchOpen} />
      )}
    </div>
  )
}
