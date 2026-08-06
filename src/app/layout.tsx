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
              color1: "#030805", // Почти черный, базовый фон
              color2: "#08170d", // Темно-зеленый
              color3: "#143a20", // Изумрудный акцент для переливов
              rotation: 45,
              proportion: 50,
              scale: 0.4, // Масштаб пятен (чем меньше, тем крупнее пятна)
              speed: 10,
              distortion: 15,
              swirl: 40,
              swirlIterations: 8,
              softness: 100,
              offset: 0,
              shape: "Checks", // <--- ИМЕННО ЭТО делает фон на весь экран
              shapeSize: 60,
            }} 
            noise={{ opacity: 0.15, scale: 1 }} 
          />
        </div>

        {/* Затемнение чуть слабее (40%), чтобы фон было лучше видно */}
        <div className="fixed inset-0 z-[-1] bg-black/40 pointer-events-none backdrop-blur-[2px]" />

        {/* Навигация */}
        <Navbar />
        
        {/* Основной контент на всю высоту без фиксированного pt-28, 
            чтобы лендинг занимал экран от края до края */}
        <main className="flex-1 flex flex-col min-h-screen">
          {children}
        </main>

        <Analytics />
      </body>
    </html>
  );
}