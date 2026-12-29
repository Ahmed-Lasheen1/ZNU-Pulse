/// <reference types="vite/client" />

// Browser APIs the app feature-detects that TypeScript's DOM library does not declare.
interface Navigator {
  // Network Information API (Chromium only).
  readonly connection?: { saveData?: boolean; effectiveType?: string }
  // True when an iOS web app runs from the Home Screen.
  readonly standalone?: boolean
}
