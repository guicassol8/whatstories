import { createFileRoute, redirect } from "@tanstack/react-router"
import { SearchPage } from "@/components/search/search-page"

export const Route = createFileRoute("/search")({
  validateSearch: (search: Record<string, unknown>): { q?: string } => ({
    q: typeof search.q === "string" ? search.q : undefined,
  }),
  beforeLoad: ({ context }) => {
    if (context.getDbStatus().kind !== "loaded") {
      throw redirect({ to: "/" })
    }
  },
  component: SearchRoute,
})

function SearchRoute() {
  const { q } = Route.useSearch()
  return <SearchPage initialQuery={q ?? ""} />
}
