/** Chrome/Edge/Samsung Internet event fired when the app can be installed. Not in TS's DOM lib. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface Window {
  /** Saved by the inline script in app/layout.tsx so it isn't missed before React loads. */
  __installPrompt?: BeforeInstallPromptEvent | null;
}

interface Navigator {
  /** iOS Safari: true when opened from the home screen. */
  readonly standalone?: boolean;
}
