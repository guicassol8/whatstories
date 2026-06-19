/** Whether the File System Access directory picker is available (Chromium). */
export function isFsaSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.showDirectoryPicker === "function"
  )
}
