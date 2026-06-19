import { cn } from "@/lib/utils"
import { formatTime } from "@/lib/format"
import type { DayMessage } from "@/db/types"

export function MessageBubble({ message }: { message: DayMessage }) {
  const fromMe = message.fromMe === 1
  const isMedia = message.corpo == null

  return (
    <div className={cn("flex", fromMe ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[80%] rounded-2xl px-3 py-2 text-sm shadow-sm",
          fromMe
            ? "rounded-br-sm bg-primary text-primary-foreground"
            : "rounded-bl-sm bg-muted text-foreground",
        )}
      >
        {isMedia ? (
          <span className="italic opacity-70">&lt;mídia&gt;</span>
        ) : (
          <span className="break-words whitespace-pre-wrap">{message.corpo}</span>
        )}
        <span
          className={cn(
            "ml-2 inline-block align-bottom text-[10px] tabular-nums",
            fromMe ? "text-primary-foreground/60" : "text-muted-foreground",
          )}
        >
          {formatTime(message.ts)}
        </span>
      </div>
    </div>
  )
}
