import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Konfigurasi Capacitor Android untuk Mie Dower.
 *
 * Ganti nilai `server.url` dengan domain Vercel produksi Anda
 * atau atur lewat environment variable CAPACITOR_SERVER_URL saat menjalankan `npx cap sync android`.
 */
const serverUrl =
  process.env.CAPACITOR_SERVER_URL || "https://miedower.vercel.app";

const config: CapacitorConfig = {
  appId: "com.miedower.app",
  appName: "Mie Dower",
  webDir: "public",
  server: {
    url: serverUrl,
    cleartext: false,
    androidScheme: "https",
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
