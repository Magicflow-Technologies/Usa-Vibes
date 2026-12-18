import type { Metadata, Viewport } from "next";
import { AppPreferencesProvider } from "@/components/AppPreferencesProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "USA Vibes | Glow & Shop, Justo para ti",
  description:
    "USA Vibes — Glow & Shop, Justo para ti. Moda seleccionada en EE. UU. con envío a todo Ecuador.",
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
