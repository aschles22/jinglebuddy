import type { Metadata } from "next";
import { GameProvider } from "@/components/game";
import { Celebration } from "@/components/map";
import "./globals.css";

export const metadata: Metadata = {
  title: "JingleBuddy (prototype)",
  description: "Small missions. Big Christmas magic.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <GameProvider>
          {children}
          <Celebration />
        </GameProvider>
      </body>
    </html>
  );
}
