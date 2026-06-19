import { createFileRoute } from "@tanstack/react-router"
import { DayList } from "@/components/days/day-list"

export const Route = createFileRoute("/days/")({
  component: DayList,
})
