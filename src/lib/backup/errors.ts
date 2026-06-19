export type BackupErrorCode =
  | "NoBackupSelected"
  | "ManifestMissing"
  | "ManifestUnreadableOrEncrypted"
  | "WhatsAppNotFound"
  | "ChatStorageMissing"
  | "ChatStorageTooLarge"
  | "Unknown"

export class BackupError extends Error {
  readonly code: BackupErrorCode
  constructor(code: BackupErrorCode, message?: string, options?: ErrorOptions) {
    super(message ?? code, options)
    this.name = "BackupError"
    this.code = code
  }
}

/** User-facing pt-BR message for each error code. */
export function userMessage(code: BackupErrorCode): string {
  switch (code) {
    case "NoBackupSelected":
      return "Nenhuma pasta de backup selecionada."
    case "ManifestMissing":
      return "Manifest.db não encontrado. Selecione a pasta <UDID> do backup (a que contém o arquivo Manifest.db)."
    case "ManifestUnreadableOrEncrypted":
      return "Backup não encontrado ou criptografado. Este app só lê backups sem criptografia."
    case "WhatsAppNotFound":
      return "WhatsApp não foi encontrado neste backup."
    case "ChatStorageMissing":
      return "O índice aponta para o ChatStorage.sqlite, mas o arquivo não existe no backup (backup incompleto)."
    case "ChatStorageTooLarge":
      return "O banco de conversas é grande demais para o navegador carregar. Tente em um navegador 64-bit ou com mais memória."
    case "Unknown":
      return "Não foi possível ler as conversas. Tente novamente."
  }
}

/** Map any thrown value into the user-facing message. */
export function toUserMessage(error: unknown): string {
  if (error instanceof BackupError) return userMessage(error.code)
  return userMessage("Unknown")
}
