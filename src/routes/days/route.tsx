import { createFileRoute, Outlet, redirect } from "@tanstack/react-router"

export const Route = createFileRoute("/days")({
  // One guard for the whole /days subtree: require a loaded backup.
  beforeLoad: ({ context }) => {
    if (context.getDbStatus().kind !== "loaded") {
      throw redirect({ to: "/" })
    }
  },
  component: Outlet,
})
