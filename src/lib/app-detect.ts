/**
 * Client-side helpers to distinguish the Mie Dower Android native app WebView
 * from regular mobile/desktop browsers.
 */
export const MIEDOWER_APP_UA_TOKEN = "MieDowerAndroid";

export function isMieDowerAndroidApp(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator?.userAgent || "";
  if (ua.includes(MIEDOWER_APP_UA_TOKEN)) return true;

  // Also support Capacitor native WebView if used
  const cap = (
    window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }
  ).Capacitor;
  if (typeof cap?.isNativePlatform === "function" && cap.isNativePlatform()) {
    return true;
  }

  return false;
}

export function isMobileBrowser(): boolean {
  if (typeof window === "undefined") return false;
  if (isMieDowerAndroidApp()) return false;
  const ua = window.navigator?.userAgent || "";
  return /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
}
