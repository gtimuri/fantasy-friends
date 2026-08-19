'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { Trophy, Users, Gift, Globe, Flame, ArrowRight, Sparkles } from 'lucide-react';

export default function AboutPage() {
  const features = [
    {
      icon: <Flame className="w-8 h-8 text-[#00e676]" />,
      title: 'Дух соперничества',
      description: 'Главная эмоция нашего проекта — это чистый азарт. Вызов друзьям, борьба за каждую позицию в таблице и тактическая дуэль в каждом туре.',
      badge: 'Азарт'
    },
    {
      icon: <Globe className="w-8 h-8 text-blue-400" />,
      title: 'Игроки со всего мира',
      description: 'Мы строим международное комьюнити любителей футбола. Неважно, откуда ты — нас объединяет любовь к самой красивой игре на планете.',
      badge: 'Глобальность'
    },
    {
      icon: <Gift className="w-8 h-8 text-amber-400" />,
      title: 'Призы и турниры',
      description: 'Впереди вас ждут турниры с призовыми фондами, партнерские ивенты и эксклюзивные награды для лучших менеджеров сезонов.',
      badge: 'Скоро'
    },
    {
      icon: <Users className="w-8 h-8 text-purple-400" />,
      title: 'Развитие вместе',
      description: 'Мы открыты к фидбеку и развиваем платформу прямо на ваших глазах. Каждая новая функция создается с оглядкой на пожелания нашего сообщества.',
      badge: 'Сообщество'
    }
  ];

  return (
    <div className="min-h-screen bg-transparent font-sans text-gray-200 pb-20 px-4 md:px-8 relative overflow-hidden">
      
      {/* ФОНОВАЯ КАРТИНКА С ЗАТЕМНЕНИЕМ */}
      <div 
        className="fixed inset-0 bg-cover pointer-events-none z-0 opacity-40"
        style={{ 
          backgroundImage: "url('/wallpaper-epl.png')",
          backgroundPosition: 'center 20%' 
        }}
      />
      <div className="fixed inset-0 bg-black/80 pointer-events-none z-0" />

      <div className="max-w-5xl mx-auto relative z-10 pt-12">

        {/* ВЕРХНИЙ БАННЕР / HERO */}
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center space-y-4 mb-16"
        >
          <div className="inline-flex items-center gap-2 bg-[#00e676]/10 border border-[#00e676]/30 px-3.5 py-1.5 rounded-full text-[#00e676] text-xs font-black uppercase tracking-widest">
            <Sparkles className="w-3.5 h-3.5 animate-pulse" />
            <span>О проекте • Fantasy & Friends</span>
          </div>

          <h1 className="text-3xl sm:text-5xl md:text-6xl font-black text-white uppercase tracking-tight leading-none">
            Футбол — это <span className="text-[#00e676] drop-shadow-[0_0_25px_rgba(0,230,118,0.4)]">Больше, Чем Игра</span>
          </h1>

          <p className="text-zinc-400 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed font-medium">
            Мы создаем современную Fantasy-платформу, где каждый болельщик может почувствовать себя главным тренером, собрать уникальный состав и доказать свое превосходство в турнирной таблице.
          </p>
        </motion.div>

        {/* БЛОК С ФИЧАМИ (ДВИГАЮТСЯ ПРИ СКРОЛЛЕ) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-16">
          {features.map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-50px' }}
              transition={{ duration: 0.5, delay: index * 0.15 }}
              whileHover={{ scale: 1.02 }}
              className="bg-[#12141a]/90 backdrop-blur-xl border border-white/[0.08] p-6 rounded-3xl relative overflow-hidden shadow-2xl group hover:border-[#00e676]/40 transition-all"
            >
              {/* Легкое неоновое свечение в углу при наведении */}
              <div className="absolute top-0 right-0 w-32 h-32 bg-[#00e676]/5 rounded-full blur-2xl group-hover:bg-[#00e676]/15 transition-all pointer-events-none" />

              <div className="flex justify-between items-start mb-4">
                <div className="p-3 bg-white/[0.04] border border-white/[0.06] rounded-2xl group-hover:border-[#00e676]/30 transition">
                  {feature.icon}
                </div>
                <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-md bg-white/[0.05] text-zinc-400 border border-white/[0.06]">
                  {feature.badge}
                </span>
              </div>

              <h3 className="text-xl font-black text-white uppercase tracking-wide mb-2 group-hover:text-[#00e676] transition-colors">
                {feature.title}
              </h3>

              <p className="text-zinc-400 text-xs sm:text-sm leading-relaxed font-medium">
                {feature.description}
              </p>
            </motion.div>
          ))}
        </div>

        {/* ЦЕЛЬ И ВИДЕНИЕ (БОЛЬШОЙ БЛОК) */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="relative bg-gradient-to-r from-[#0c1218] via-[#0f1d16] to-[#0c1218] border border-[#00e676]/30 rounded-3xl p-8 sm:p-12 shadow-[0_0_50px_rgba(0,230,118,0.1)] text-center space-y-6 overflow-hidden"
        >
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-96 h-96 bg-[#00e676]/10 rounded-full blur-3xl pointer-events-none" />

          <Trophy className="w-12 h-12 text-[#00e676] mx-auto drop-shadow-[0_0_15px_rgba(0,230,118,0.6)]" />

          <h2 className="text-2xl sm:text-4xl font-black text-white uppercase tracking-tight">
            Наша Главная <span className="text-[#00e676]">Цель</span>
          </h2>

          <p className="text-zinc-300 text-xs sm:text-base max-w-3xl mx-auto leading-relaxed font-medium">
            Мы не просто пишем код — мы живем футболом. Наша цель — объединить миллионы фанатов со всех континентов в единую лигу, где решают не миллионные контракты, а ваша футбольная интуиция и тактическое мышление.
          </p>

          <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/epl/squad"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-[#00e676] text-black font-black uppercase text-xs tracking-widest hover:bg-[#00c853] transition shadow-[0_0_30px_rgba(0,230,118,0.3)] hover:scale-105"
            >
              <span>Собрать Состав</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <a
              href="https://t.me/fantasyandfriends"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-white/[0.05] border border-white/10 text-white font-black uppercase text-xs tracking-widest hover:bg-white/10 transition"
            >
              <span>Telegram-Канал</span>
            </a>
          </div>
        </motion.div>

      </div>
    </div>
  );
}