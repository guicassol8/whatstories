import { createRouter } from "@tanstack/react-router"
import { routeTree } from "./routeTree.gen"
import { queryClient } from "@/lib/query-client"
import { backupClient } from "@/lib/backup"

export const router = createRouter({
  routeTree,
  context: {
    queryClient,
    getDbStatus: () => backupClient.getStatus(),
  },
  defaultPreload: "intent",
  scrollRestoration: true,
})

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router
  }
}
