import { createFileRoute } from "@tanstack/react-router"
import { DayView } from "@/components/day/day-view"

export const Route = createFileRoute("/days/$date")({
  component: DayRoute,
})

function DayRoute() {
  const { date } = Route.useParams()
  return <DayView date={date} />
}
