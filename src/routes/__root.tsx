import { createRootRouteWithContext } from "@tanstack/react-router"
import { AppLayout } from "@/components/layout/app-layout"
import type { RouterContext } from "@/lib/router-context"

export const Route = createRootRouteWithContext<RouterContext>()({
  component: AppLayout,
  notFoundComponent: () => (
    <div className="py-20 text-center text-sm text-muted-foreground">
      Página não encontrada.
    </div>
  ),
})
