import { createFileRoute, redirect } from "@tanstack/react-router"
import { BackupPicker } from "@/components/backup/backup-picker"

export const Route = createFileRoute("/")({
  beforeLoad: ({ context }) => {
    // If a backup is already loaded, skip the splash and go to the collection.
    if (context.getDbStatus().kind === "loaded") {
      throw redirect({ to: "/days" })
    }
  },
  component: BackupPicker,
})
