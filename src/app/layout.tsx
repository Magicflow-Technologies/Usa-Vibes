import type { Metadata, Viewport } from "next";
import { AppPreferencesProvider } from "@/components/AppPreferencesProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "USA Vibes | Moda EE. UU. → Ecuador & Inventario IA (Beta)",
  description:
    "Tienda online curada en Estados Unidos con envío inmediato a Ecuador y sistema de inventario, etiquetado SKU/QR y Estudio IA.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "USA Vibes",
  },
};

export const viewport: Viewport = {
  themeColor: "#141413",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body className="min-h-dvh bg-boutique-canvas text-[#141413] dark:text-[#F5F5F4] font-sans antialiased transition-colors duration-300 selection:bg-[#141413] selection:text-[#FFFBF5] dark:selection:bg-[#F59E0B] dark:selection:text-[#090B12]">
        <AppPreferencesProvider>{children}</AppPreferencesProvider>
      </body>
    </html>
  );
}
