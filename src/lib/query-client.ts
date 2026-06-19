import { QueryClient } from "@tanstack/react-query"

// The loaded backup is an immutable snapshot for the session: data never goes
// stale, retrying a SQL error is pointless, and there is nothing to refetch.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: Infinity,
      gcTime: Infinity,
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
})
