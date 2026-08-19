'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { createClient } from '@supabase/supabase-js';
import { 
  HelpCircle, 
  Search, 
  ChevronDown, 
  Sparkles, 
  MessageCircle,
  ThumbsUp,
  ThumbsDown,
  Flame,
  Send
} from 'lucide-react';

// Инициализация Supabase
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface FAQItem {
  id: string;
  category: 'general' | 'squad' | 'points' | 'predicts' | 'prizes';
  question: string;
  answer: React.ReactNode;
  isHot?: boolean;
}

export default function FAQPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [openId, setOpenId] = useState<string | null>('g1'); // По умолчанию открыт первый вопрос
  const [feedback, setFeedback] = useState<Record<string, 'like' | 'dislike'>>({});

  const categories = [
    { id: 'all', label: 'Все вопросы' },
    { id: 'general', label: 'О проекте' },
    { id: 'squad', label: 'Состав & Замены' },
    { id: 'points', label: 'Очки & Капитан' },
    { id: 'predicts', label: 'Предикты' },
    { id: 'prizes', label: 'Призы & Ивенты' },
  ];

  const faqData: FAQItem[] = [
    // --- О ПРОЕКТЕ ---
    {
      id: 'g1',
      category: 'general',
      isHot: true,
      question: 'Игра полностью бесплатная?',
      answer: (
        <p>
          Да, участие в <strong className="text-[#00e676]">Fantasy & Friends</strong> абсолютно бесплатное. Мы создали этот проект из чистой любви к футболу. В будущем планируются турниры с призовыми фондами, но базовый функционал всегда останется бесплатным.
        </p>
      )
    },
    {
      id: 'g2',
      category: 'general',
      isHot: true,
      question: 'Есть ли мобильное приложение или адаптация?',
      answer: (
        <p>
          Прямо сейчас мы активно работаем над <strong className="text-white">улучшением мобильной версии сайта</strong>, чтобы играть со смартфона было максимально удобно. Полноценное мобильное приложение также в наших ближайших планах!
        </p>
      )
    },
    {
      id: 'g3',
      category: 'general',
      question: 'Я нашел баг или у меня есть идея. Куда написать?',
      answer: (
        <p>
          Мы обожаем фидбек! Пишите нам напрямую в наш Telegram-канал <a href="https://t.me/fantasyandfriends" target="_blank" rel="noopener noreferrer" className="text-[#00e676] font-bold hover:underline">@fantasyandfriends</a> или на почту <strong className="text-white">hoopsnationad@gmail.com</strong>. Каждое сообщение помогает делать платформу лучше!
        </p>
      )
    },
    {
      id: 'g4',
      category: 'general',
      question: 'Планируются ли другие лиги (Лига Чемпионов, Ла Лига)?',
      answer: (
        <p>
          Прямо сейчас наш главный фокус — <strong className="text-white">АПЛ</strong>. Однако раздел <strong className="text-blue-400">Лига Чемпионов</strong> появится совсем скоро, а в будущем добавим и остальные топ-чемпионаты!
        </p>
      )
    },
    {
      id: 'g5',
      category: 'general',
      question: 'Как создать свою приватную лигу и пригласить друзей?',
      answer: (
        <p>
          Функция приватных мини-лиг с уникальными инвайт-кодами находится в финальной стадии разработки! Вы сможете соревноваться в отдельном зачете только со своими друзьями.
        </p>
      )
    },

    // --- СОСТАВ & ЗАМЕНЫ ---
    {
      id: 's1',
      category: 'squad',
      isHot: true,
      question: 'Как собрать свою команду?',
      answer: (
        <p>
          Вам дается виртуальный бюджет <strong className="text-white">100.0</strong>, на который необходимо выбрать <strong className="text-[#00e676]">15 игроков</strong>: 2 вратаря, 5 защитников, 5 полузащитников и 3 нападающих. Из одного реального клуба можно взять <strong className="text-amber-400">не более 3 футболистов</strong>.
        </p>
      )
    },
    {
      id: 's2',
      category: 'squad',
      question: 'Сколько замен можно делать между турами?',
      answer: (
        <p>
          Перед каждым следующим туром вам предоставляется <strong className="text-white">3 бесплатные замены</strong>. Все дополнительные замены сверх лимита будут вычитать штрафные очки из вашего итогового результата.
        </p>
      )
    },
    {
      id: 's3',
      category: 'squad',
      question: 'Когда наступает дедлайн тура?',
      answer: (
        <p>
          Дедлайн фиксируется ровно за <strong className="text-white">1 час до старта первого матча</strong> текущего тура. После этого изменения состава и предиктов блокируются.
        </p>
      )
    },

    // --- ОЧКИ & КАПИТАН ---
    {
      id: 'p3',
      category: 'points',
      isHot: true,
      question: 'Как считаются очки, если я играю в нескольких турнирах (АПЛ, ЛЧ)?',
      answer: (
        <p>
          Для каждой лиги (АПЛ, Лига Чемпионов и др.) ведется <strong className="text-white">свой отдельный рейтинг</strong>. Очки за состав и верные предикты идут в зачет именно того турнира, к которому они относятся.
          <br /><br />
          Однако для самых активных менеджеров у нас существует <strong className="text-[#00e676]">Глобальный рейтинг</strong> — он суммирует все ваши заработанные очки абсолютно во всех лигах проекта!
        </p>
      )
    },
    {
      id: 'p1',
      category: 'points',
      question: 'Зачем нужен Капитан (C) и Вице-капитан (V)?',
      answer: (
        <p>
          Очки <strong className="text-[#00e676]">Капитана (C)</strong> за тур <strong className="text-white">удваиваются (x2)</strong>. Если капитан не сыграл ни одной минуты в туре, бонус x2 автоматически переходит к <strong className="text-white">Вице-капитану (V)</strong>.
        </p>
      )
    },
    {
      id: 'p2',
      category: 'points',
      question: 'За что игроки получают очки?',
      answer: (
        <div className="space-y-2">
          <p>Очки начисляются за реальные действия футболистов в матчах:</p>
          <ul className="list-disc list-inside space-y-1 text-zinc-300">
            <li><strong className="text-white">Гол:</strong> ВР/ЗЩ — +6, ПЗ — +5, НАП — +4</li>
            <li><strong className="text-white">Голевая передача:</strong> Всем позициям — +3</li>
            <li><strong className="text-white">Сухой матч:</strong> ВР/ЗЩ — +4, ПЗ — +1</li>
            <li><strong className="text-white">Сейвы / Пенальти:</strong> За 3 сейва — +1; Отбитый пенальти — +5</li>
          </ul>
        </div>
      )
    },

    // --- ПРЕДИКТЫ ---
    {
      id: 'pr1',
      category: 'predicts',
      question: 'Как работает раздел «Предикты»?',
      answer: (
        <div className="space-y-3">
          <p>
            В каждом туре доступно 5 вопросов-прогнозов на матчи. Вам нужно выбрать <strong className="text-white">3 любых исхода</strong> до дедлайна. За каждый верный предикт вы получаете <strong className="text-[#00e676]">+1 бонусное очко</strong>.
          </p>
          <div className="bg-white/[0.05] border border-white/[0.05] rounded-xl p-3 text-xs text-zinc-400">
            <strong className="text-white">Важно:</strong> заработанные очки за предикты добавляются к рейтингу <strong className="text-white">исключительно той лиги</strong>, в рамках которой вы делали прогноз (например, предикты АПЛ дают очки только в рейтинг АПЛ и Глобальный рейтинг).
          </div>
        </div>
      )
    },

    // --- ПРИЗЫ ---
    {
      id: 'prz1',
      category: 'prizes',
      question: 'Будут ли призы и турниры с наградами?',
      answer: (
        <p>
          Да! Мы планируем запуск спонсорских ивентов и сезонных зачетов с призовыми фондами и памятными подарками для лучших менеджеров.
        </p>
      )
    }
  ];

  // Функция обработки лайков/дизлайков с отправкой в Supabase
  const handleFeedback = async (id: string, type: 'like' | 'dislike') => {
    // 1. Мгновенно обновляем интерфейс для пользователя
    setFeedback(prev => ({ ...prev, [id]: type }));

    // 2. Отправляем данные в таблицу faq_feedback в Supabase
    const { error } = await supabase
      .from('faq_feedback')
      .insert([
        { question_id: id, vote_type: type }
      ]);

    if (error) {
      console.error('Ошибка сохранения фидбека в Supabase:', error.message);
    }
  };

  const filteredFaq = faqData.filter(item => {
    const matchesCategory = activeCategory === 'all' || item.category === activeCategory;
    const matchesSearch = item.question.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="min-h-screen bg-transparent font-sans text-gray-200 pb-20 px-4 md:px-8 relative overflow-hidden">
      
      {/* ФОНОВАЯ КАРТИНКА С ЗАТЕМНЕНИЕМ */}
      <div 
        className="fixed inset-0 bg-cover pointer-events-none z-0 opacity-35"
        style={{ 
          backgroundImage: "url('/wallpaper-epl.png')",
          backgroundPosition: 'center 20%' 
        }}
      />
      <div className="fixed inset-0 bg-black/80 pointer-events-none z-0" />

      <div className="max-w-4xl mx-auto relative z-10 pt-10">

        {/* ШАПКА РАЗДЕЛА */}
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center space-y-4 mb-10"
        >
          <div className="inline-flex items-center gap-2 bg-[#00e676]/10 border border-[#00e676]/30 px-3.5 py-1.5 rounded-full text-[#00e676] text-xs font-black uppercase tracking-widest">
            <Sparkles className="w-3.5 h-3.5 animate-pulse" />
            <span>База знаний • Fantasy & Friends</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black text-white uppercase tracking-tight">
            Часто Задаваемые <span className="text-[#00e676]">Вопросы</span>
          </h1>

          <p className="text-zinc-400 text-xs sm:text-sm max-w-xl mx-auto font-medium">
            Всё, что нужно знать о правилах игры, обновлениях, мобильной версии и нашем сообществе.
          </p>
        </motion.div>

        {/* ПОИСК И ФИЛЬТРЫ */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="space-y-4 mb-8"
        >
          {/* Поле поиска */}
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
            <input 
              type="text"
              placeholder="Поиск по вопросам..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#12141a]/90 backdrop-blur-xl border border-white/[0.08] text-white rounded-2xl py-3.5 pl-12 pr-4 text-xs sm:text-sm font-medium outline-none focus:border-[#00e676] shadow-xl transition"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white text-xs font-bold"
              >
                Очистить
              </button>
            )}
          </div>

          {/* Фильтры категорий */}
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider whitespace-nowrap transition-all ${
                  activeCategory === cat.id
                    ? 'bg-[#00e676] text-black shadow-[0_0_20px_rgba(0,230,118,0.3)]'
                    : 'bg-[#12141a]/80 text-zinc-400 border border-white/[0.06] hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </motion.div>

        {/* СПИСОК ВОПРОСОВ (АККОРДЕОН С Framer Motion) */}
        <div className="space-y-3 mb-16">
          <AnimatePresence>
            {filteredFaq.length > 0 ? (
              filteredFaq.map((item, index) => {
                const isOpen = openId === item.id;
                const userVote = feedback[item.id];

                return (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.3, delay: index * 0.04 }}
                    className="bg-[#12141a]/90 backdrop-blur-xl border border-white/[0.08] hover:border-white/20 rounded-2xl overflow-hidden shadow-xl transition-all"
                  >
                    <button
                      onClick={() => setOpenId(isOpen ? null : item.id)}
                      className="w-full p-4 sm:p-5 text-left flex justify-between items-center gap-4 group"
                    >
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-xl border transition shrink-0 ${
                          isOpen 
                            ? 'bg-[#00e676]/20 border-[#00e676]/40 text-[#00e676]' 
                            : 'bg-white/[0.03] border-white/[0.06] text-zinc-400 group-hover:text-white'
                        }`}>
                          <HelpCircle className="w-4 h-4" />
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm sm:text-base font-black text-white uppercase tracking-wide group-hover:text-[#00e676] transition-colors">
                            {item.question}
                          </span>

                          {/* ТЕГ 🔥 ГОРЯЧИЙ ВОПРОС */}
                          {item.isHot && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-amber-400 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded-full">
                              <Flame className="w-3 h-3 text-amber-400 fill-amber-400/20" />
                              Популярное
                            </span>
                          )}
                        </div>
                      </div>

                      <ChevronDown 
                        className={`w-5 h-5 text-zinc-400 transition-transform duration-300 shrink-0 ${
                          isOpen ? 'rotate-180 text-[#00e676]' : ''
                        }`} 
                      />
                    </button>

                    <AnimatePresence>
                      {isOpen && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.25 }}
                        >
                          <div className="px-5 pb-5 pt-1 text-xs sm:text-sm text-zinc-300 leading-relaxed font-medium border-t border-white/[0.04] space-y-4">
                            <div>{item.answer}</div>

                            {/* ИНТЕРАКТИВНЫЙ БЛОК: ПОМОГ ЛИ ОТВЕТ? */}
                            <div className="pt-3 border-t border-white/[0.04] flex items-center justify-between text-[11px] text-zinc-500 font-bold uppercase tracking-wider">
                              <span>Был ли ответ полезен?</span>
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={(e) => { e.stopPropagation(); handleFeedback(item.id, 'like'); }}
                                  className={`p-1.5 rounded-lg border transition flex items-center gap-1 ${
                                    userVote === 'like'
                                      ? 'bg-[#00e676]/20 border-[#00e676]/50 text-[#00e676]'
                                      : 'bg-white/[0.03] border-white/[0.06] hover:text-white hover:bg-white/[0.08]'
                                  }`}
                                  title="Да, спасибо!"
                                >
                                  <ThumbsUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={(e) => { e.stopPropagation(); handleFeedback(item.id, 'dislike'); }}
                                  className={`p-1.5 rounded-lg border transition flex items-center gap-1 ${
                                    userVote === 'dislike'
                                      ? 'bg-red-500/20 border-red-500/50 text-red-400'
                                      : 'bg-white/[0.03] border-white/[0.06] hover:text-white hover:bg-white/[0.08]'
                                  }`}
                                  title="Нет, не совсем"
                                >
                                  <ThumbsDown className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                );
              })
            ) : (
              /* ЕСЛИ НИЧЕГО НЕ НАЙДЕНО — ПРЕДЛОЖЕНИЕ ЗАДАТЬ ВОПРОС */
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-center py-10 bg-[#12141a]/80 rounded-3xl border border-white/[0.08] p-6 space-y-3"
              >
                <HelpCircle className="w-10 h-10 text-zinc-500 mx-auto" />
                <h3 className="text-base font-black text-white uppercase tracking-wider">
                  Ответ не найден
                </h3>
                <p className="text-xs text-zinc-400 max-w-sm mx-auto font-medium">
                  Не нашли ответ на свой вопрос? Задайте его нашей команде в Telegram-канале!
                </p>
                <a
                  href="https://t.me/fantasyandfriends"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#00e676] text-black font-black uppercase text-xs tracking-widest hover:bg-[#00c853] transition mt-2 shadow-[0_0_20px_rgba(0,230,118,0.25)]"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Спросить в Telegram</span>
                </a>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* БЛОК ПОДДЕРЖКИ (ОСТАЛИСЬ ВОПРОСЫ?) */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          className="bg-gradient-to-r from-[#0c1218] via-[#0f1d16] to-[#0c1218] border border-[#00e676]/30 rounded-3xl p-6 sm:p-8 text-center space-y-4 shadow-[0_0_40px_rgba(0,230,118,0.1)] relative overflow-hidden"
        >
          <div className="w-12 h-12 bg-[#00e676]/10 border border-[#00e676]/30 rounded-2xl flex items-center justify-center mx-auto text-[#00e676]">
            <MessageCircle className="w-6 h-6" />
          </div>

          <h3 className="text-xl sm:text-2xl font-black text-white uppercase tracking-tight">
            Остались <span className="text-[#00e676]">Вопросы?</span>
          </h3>

          <p className="text-zinc-400 text-xs sm:text-sm max-w-md mx-auto font-medium">
            Напишите нам на почту или в наш Telegram-канал — мы всегда рады помочь и ответить на любое предложение!
          </p>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <a
              href="mailto:hoopsnationad@gmail.com"
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#00e676] text-black font-black uppercase text-xs tracking-widest hover:bg-[#00c853] transition shadow-[0_0_20px_rgba(0,230,118,0.25)]"
            >
              Написать нам
            </a>
            <a
              href="https://t.me/fantasyandfriends"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-white/[0.05] border border-white/10 text-white font-black uppercase text-xs tracking-widest hover:bg-white/10 transition"
            >
              Telegram-Канал
            </a>
          </div>
        </motion.div>

      </div>
    </div>
  );
}