'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { SplineScene } from '@/components/SplineScene';

export default function HomePage() {
  return (
    <main className="relative flex flex-col items-center justify-center min-h-screen w-full bg-transparent px-4 overflow-hidden selection:bg-[#00e676] selection:text-black">
      
      {/* 3D Робот на заднем плане: строго по центру, на весь экран */}
      <div className="absolute inset-0 w-full h-full z-0 opacity-70 pointer-events-auto overflow-hidden flex items-center justify-center">
        <SplineScene 
          scene="https://prod.spline.design/kZDDjO5HuC9GJUM2/scene.splinecode"
          className="w-full h-full scale-[1.7]"
        />
      </div>

      {/* Декоративный элемент: мягкое неоновое свечение */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] md:w-[800px] md:h-[800px] bg-[#00e676]/10 rounded-full blur-[120px] pointer-events-none mix-blend-screen z-0" />
      
      <div className="relative z-10 flex flex-col items-center text-center w-full max-w-5xl pointer-events-none">
        
        {/* Верхний бейдж (статус) */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="mb-8 px-5 py-2 rounded-full border border-[#00e676]/30 bg-[#00e676]/10 backdrop-blur-md shadow-[0_0_20px_rgba(0,230,118,0.15)] pointer-events-auto"
        >
          <span className="text-[#00e676] text-xs md:text-sm font-black uppercase tracking-[0.2em]">
            Новый сезон уже скоро
          </span>
        </motion.div>

        {/* Главный заголовок */}
        <motion.h1
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
          className="text-[15vw] md:text-[10vw] lg:text-[140px] leading-[0.85] font-black text-white tracking-tighter uppercase drop-shadow-[0_0_40px_rgba(0,230,118,0.2)] select-none"
        >
          FANTASY
          <br />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-white via-white to-white/40">
            & FRIENDS
          </span>
        </motion.h1>

        {/* Описание проекта */}
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.3, ease: "easeOut" }}
          className="mt-8 text-zinc-300 text-sm md:text-lg max-w-2xl font-medium leading-relaxed drop-shadow-md select-none"
        >
          Собери идеальный состав, грамотно управляй бюджетом и соревнуйся с друзьями в премиальном фэнтези-формате. 
        </motion.p>

        {/* Кнопка Call-to-Action (переход в /auth) */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.5, ease: "easeOut" }}
          className="mt-12 pointer-events-auto"
        >
          <Link 
            href="/auth" 
            className="group relative flex items-center gap-3 px-8 py-4 bg-[#00e676] text-black rounded-full font-black uppercase tracking-widest overflow-hidden transition-all hover:scale-105 active:scale-95 shadow-[0_0_30px_rgba(0,230,118,0.4)] hover:shadow-[0_0_50px_rgba(0,230,118,0.6)]"
          >
            {/* Эффект блика */}
            <div className="absolute inset-0 -translate-x-full group-hover:animate-[shimmer_1.5s_infinite] bg-gradient-to-r from-transparent via-white/50 to-transparent" />
            
            <span className="relative z-10">Участвовать</span>
            <ArrowRight className="w-5 h-5 relative z-10 group-hover:translate-x-1.5 transition-transform" />
          </Link>
        </motion.div>
      </div>

      {/* Стили для анимации блика */}
      <style dangerouslySetInnerHTML={{__html: `
        @keyframes shimmer { 
          100% { transform: translateX(100%); } 
        }
      `}} />
    </main>
  );
}