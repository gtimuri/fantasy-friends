import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import { Analytics } from '@vercel/analytics/next';
import { AnimatedGradient } from "@/components/ui/animated-gradient";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Fantasy Football",
  description: "Create your ultimate fantasy squad",
  referrer: "no-referrer",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ru"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col text-white relative bg-[#030805]">
        
        {/* Анимированный WebGL фон на весь экран */}
        <div className="fixed inset-0 z-[-1] pointer-events-none">
          <AnimatedGradient 
            config={{
              preset: "custom",
              color1: "#030805",
              color2: "#08170d",
              color3: "#143a20",
              rotation: 45,
              proportion: 50,
              scale: 0.4,
              speed: 10,
              distortion: 15,
              swirl: 40,
              swirlIterations: 8,
              softness: 100,
              offset: 0,
              shape: "Checks",
              shapeSize: 60,
            }} 
            noise={{ opacity: 0.15, scale: 1 }} 
          />
        </div>

        {/* Затемнение */}
        <div className="fixed inset-0 z-[-1] bg-black/40 pointer-events-none backdrop-blur-[2px]" />

        {/* Навбар */}
        <Navbar />
        
        {/* Глобальный отступ сверху для всех страниц */}
        <main className="flex-1 pt-28">
          {children}
        </main>

        <Analytics />
      </body>
    </html>
  );
}