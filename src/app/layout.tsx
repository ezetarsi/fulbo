import type { Metadata, Viewport } from "next";
import { Inter, Bebas_Neue } from "next/font/google";
import "./globals.css";
import { MatchBackground } from "@/components/match-background";
import { VersionWatcher } from "@/components/version-watcher";
import { PushPrompt } from "@/components/push-prompt";

const sans = Inter({ variable: "--font-sans", subsets: ["latin"] });
const display = Bebas_Neue({ variable: "--font-display", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  title: "Fulbo",
  description: "Armá equipos parejos con las cartas de tus amigos.",
  appleWebApp: { capable: true, title: "Fulbo", statusBarStyle: "black-translucent" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#04110b",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-AR" className={`${sans.variable} ${display.variable} h-full antialiased`}>
      <body className="pitch-bg min-h-full flex flex-col">
        <MatchBackground />
        <VersionWatcher />
        <PushPrompt />
        <div className="relative flex min-h-full flex-1 flex-col">{children}</div>
      </body>
    </html>
  );
}
