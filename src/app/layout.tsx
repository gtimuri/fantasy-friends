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
      <body className="min-h-full flex flex-col text-white relative">
        
        {/* Анимированный WebGL фон */}
        <div className="fixed inset-0 z-[-1] pointer-events-none">
          <AnimatedGradient 
            config={{ preset: "Ghost" }} 
            noise={{ opacity: 0.15, scale: 1 }} 
          />
        </div>

        {/* Затемнение с блюром для идеальной читаемости текста и карточек */}
        <div className="fixed inset-0 z-[-1] bg-black/60 pointer-events-none backdrop-blur-[2px]" />

        {/* Добавляем навигацию сюда */}
        <Navbar />
        
        {/* Обертка для основного контента с добавленным отступом (pt-28) */}
        <main className="flex-1 pt-28">
          {children}
        </main>

        <Analytics />
      </body>
    </html>
  );
}