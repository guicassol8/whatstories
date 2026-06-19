// Ambient declarations for browser APIs not yet in the TS DOM lib, plus a
// React augmentation for the `webkitdirectory` input attribute.

export {}

declare global {
  interface DirectoryPickerOptions {
    id?: string
    mode?: "read" | "readwrite"
    startIn?: string | FileSystemHandle
  }

  interface FilePickerAcceptType {
    description?: string
    accept: Record<string, string | string[]>
  }

  interface OpenFilePickerOptions {
    id?: string
    multiple?: boolean
    excludeAcceptAllOption?: boolean
    types?: FilePickerAcceptType[]
    startIn?: string | FileSystemHandle
  }

  interface Window {
    // File System Access API — present in Chromium, absent from the TS DOM lib.
    showDirectoryPicker?: (
      options?: DirectoryPickerOptions,
    ) => Promise<FileSystemDirectoryHandle>
    showOpenFilePicker?: (
      options?: OpenFilePickerOptions,
    ) => Promise<FileSystemFileHandle[]>
  }
}

declare module "react" {
  // `T` must match React's own signature for declaration merging to apply, even
  // though it is unused here.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface InputHTMLAttributes<T> {
    // Non-standard, Chromium/WebKit directory-upload attribute.
    webkitdirectory?: string
    directory?: string
  }
}
