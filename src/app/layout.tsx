import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { OrderProvider } from "@/context/OrderContext";
import { AndroidBackHandler } from "@/components/capacitor/AndroidBackHandler";
import { AppDownloadBanner } from "@/components/customer/AppDownloadBanner";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["500", "700"],
});

export const metadata: Metadata = {
  title: "Mie Dower | QR Table Self-Ordering",
  description:
    "Pesan Mie Dower favoritmu langsung dari meja. Cepat, praktis, bayar QRIS atau di kasir.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#D92D20",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#FAF8F5] text-zinc-900">
        <OrderProvider>
          <AndroidBackHandler />
          {children}
          <AppDownloadBanner />
        </OrderProvider>
      </body>
    </html>
  );
}
