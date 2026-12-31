import type { Metadata, Viewport } from "next";
import "./globals.css";
import { MotionConfig } from "framer-motion";
import Navbar from "@/components/Navbar";
import WrappedEntry from "@/components/wrapped/WrappedEntry";
import { Analytics } from '@vercel/analytics/next';

export const metadata: Metadata = {
  title: "Fantasy Football",
  description: "Create your ultimate fantasy squad",
  referrer: "no-referrer",
  appleWebApp: { capable: true, title: "F&F", statusBarStyle: "black-translucent" },
  icons: { apple: "/pwa/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0b161d",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ru"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col text-white relative bg-background">
        
        {/* Навбар */}
        <MotionConfig reducedMotion="user">
          <Navbar />
          <main className="flex-1 pt-[68px] lg:pt-[72px]">
            <WrappedEntry />
            {children}
          </main>
        </MotionConfig>

        <Analytics />
      </body>
    </html>
  );
}