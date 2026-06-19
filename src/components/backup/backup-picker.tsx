import { useEffect, useRef } from "react"
import { useNavigate } from "@tanstack/react-router"
import { motion } from "motion/react"
import {
  AlertTriangle,
  FileText,
  FolderOpen,
  Loader2,
  MessageSquareText,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { useBackup } from "@/hooks/use-backup"
import { isFsaSupported } from "@/lib/backup"
import { userMessage } from "@/lib/backup"
import type { BackupStatus } from "@/lib/backup"

const STEP_LABEL: Record<
  Extract<BackupStatus, { kind: "loading" }>["step"],
  string
> = {
  opening: "Abrindo seletor…",
  "reading-manifest": "Lendo o índice do backup…",
  indexing: "Indexando arquivos do backup…",
  "loading-chatstorage": "Carregando suas conversas…",
}

export function BackupPicker() {
  const {
    status,
    selectViaFSA,
    selectViaInput,
    selectChatStorageFile,
    selectChatStorageFromFile,
    reset,
  } = useBackup()
  const navigate = useNavigate()
  const inputRef = useRef<HTMLInputElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const fsa = isFsaSupported()

  useEffect(() => {
    if (status.kind === "loaded") {
      navigate({ to: "/days" })
    }
  }, [status.kind, navigate])

  return (
    <div className="flex min-h-[70vh] items-center justify-center">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="w-full max-w-md"
      >
        <Card>
          <CardContent className="flex flex-col items-center gap-5 px-6 py-10 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <MessageSquareText className="size-7" />
            </div>

            <div className="space-y-1">
              <h1 className="text-2xl font-semibold tracking-tight">whatstories</h1>
              <p className="text-sm text-muted-foreground">
                Reviva suas conversas do WhatsApp, um dia por vez.
              </p>
            </div>

            {status.kind === "loading" ? (
              <div className="w-full space-y-3">
                <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" />
                  {STEP_LABEL[status.step]}
                </div>
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-2/3" />
              </div>
            ) : status.kind === "error" ? (
              <div className="w-full space-y-4">
                <div className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-left text-sm text-destructive">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  <span>{userMessage(status.code)}</span>
                </div>
                <Button onClick={() => reset()} className="w-full">
                  Tentar novamente
                </Button>
              </div>
            ) : (
              <div className="w-full space-y-3">
                <Button
                  size="lg"
                  className="w-full gap-2"
                  onClick={() =>
                    fsa ? selectViaFSA() : inputRef.current?.click()
                  }
                >
                  <FolderOpen className="size-4" />
                  Selecionar backup
                </Button>
                <p className="text-xs text-muted-foreground">
                  Selecione a pasta <code>&lt;UDID&gt;</code> do backup não
                  criptografado do iPhone (a que contém <code>Manifest.db</code>).
                </p>

                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full gap-2 text-muted-foreground"
                  onClick={() =>
                    fsa ? selectChatStorageFile() : fileInputRef.current?.click()
                  }
                >
                  <FileText className="size-4" />
                  Já tenho o ChatStorage.sqlite
                </Button>

                {!fsa && (
                  <p className="text-xs text-amber-600 dark:text-amber-500">
                    Para a melhor experiência, use um navegador Chromium
                    (Chrome/Edge/Brave). No seu navegador, todo o backup será lido
                    de uma vez.
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* webkitdirectory fallback for non-FSA browsers (full backup folder) */}
      <input
        ref={inputRef}
        type="file"
        webkitdirectory=""
        directory=""
        multiple
        hidden
        onChange={(e) => {
          const files = e.target.files
          if (files && files.length > 0) selectViaInput(files)
        }}
      />

      {/* single-file fallback for non-FSA browsers (extracted ChatStorage.sqlite) */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".sqlite,.db,application/x-sqlite3"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) selectChatStorageFromFile(file)
        }}
      />
    </div>
  )
}
