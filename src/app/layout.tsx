import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Pulleys Business OS", template: "%s · Pulleys OS" },
  description: "Centro de operaciones interno de Pulleys",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Pulleys OS", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#1b2227",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="relative min-h-full font-sans">
        <div aria-hidden className="scene"><div className="scene-photo" /><div className="scene-mist" /><div className="scene-mist" /></div>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
