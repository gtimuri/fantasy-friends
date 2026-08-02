'use client';
import Link from 'next/link';
import { CHANGELOG_DATA } from '@/data/changelog';

export default function ChangelogPage() {
  return (
    <div className="min-h-screen bg-[#060709] font-sans text-gray-200 flex flex-col items-center pt-8 pb-20 px-4">
      <div className="w-full max-w-3xl space-y-8 animate-fade-in">
        
        {/* Шапка страницы */}
        <div className="bg-[#12141a]/85 backdrop-blur-2xl p-6 rounded-2xl border border-white/[0.06] shadow-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <span className="text-[10px] font-black text-[#00e676] uppercase tracking-widest bg-[#00e676]/10 px-3 py-1 rounded-full border border-[#00e676]/20">
              История обновлений
            </span>
            <h1 className="text-2xl font-black text-white uppercase tracking-wide mt-2">Патч-ноуты</h1>
          </div>
          <Link 
            href="/profile" 
            className="text-xs font-black uppercase tracking-wider text-zinc-400 bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.08] px-4 py-2.5 rounded-xl transition"
          >
            ← В профиль
          </Link>
        </div>

        {/* Список патчей */}
        <div className="space-y-6">
          {CHANGELOG_DATA.map((item) => (
            <div 
              key={item.version}
              className="bg-[#12141a]/85 backdrop-blur-2xl border border-white/[0.06] rounded-2xl p-6 shadow-2xl relative overflow-hidden group hover:border-[#00e676]/30 transition-all duration-300"
            >
              {/* Верхняя строка патча */}
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-3">
                  <span className="text-sm font-black text-[#00e676] bg-[#00e676]/10 px-3 py-1 rounded-lg border border-[#00e676]/20 font-mono">
                    {item.version}
                  </span>
                  <span className="text-xs text-zinc-500 font-bold">{item.date}</span>
                </div>
                {item.tag && (
                  <span className="text-[10px] font-black uppercase tracking-wider text-zinc-300 bg-white/[0.05] border border-white/[0.08] px-2.5 py-1 rounded-md">
                    {item.tag}
                  </span>
                )}
              </div>

              {/* Заголовок и описание */}
              <h2 className="text-xl font-black text-white mb-2">{item.title}</h2>
              {item.description && (
                <p className="text-xs text-zinc-400 font-medium leading-relaxed mb-6 italic border-l-2 border-[#00e676]/40 pl-3 py-0.5">
                  {item.description}
                </p>
              )}

              {/* Разделы изменений в стиле Dota 2 / AAA игр */}
              <div className="space-y-4 mt-4">
                {item.sections.map((sec, sIdx) => (
                  <div key={sIdx} className="bg-[#060709] rounded-xl p-4 border border-white/[0.04] shadow-inner">
                    <div className="text-xs font-black uppercase tracking-wider text-[#00e676] mb-3 flex items-center gap-2">
                      <span>{sec.category}</span>
                    </div>
                    <ul className="space-y-2.5">
                      {sec.items.map((change, cIdx) => (
                        <li key={cIdx} className="text-xs text-zinc-300 font-medium flex items-start gap-2.5 leading-relaxed">
                          <span className="text-zinc-600 font-bold mt-0.5">•</span>
                          <span>{change}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

            </div>
          ))}
        </div>

      </div>

      <style dangerouslySetInnerHTML={{__html: `
        @keyframes fadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
        .animate-fade-in { animation: fadeIn 0.3s ease-out forwards; }
      `}} />
    </div>
  );
  export const CHANGELOG_DATA = [
  // --- НАЧАЛО НОВОГО ПАТЧА (Вставь это в самый верх) ---
  {
    version: 'v1.2.0',
    date: '02.08.2026',
    tag: 'Major Update',
    title: '3D-Аватары и Карточки Игроков',
    description: 'Глобальное обновление визуального стиля приложения. Мы полностью переработали систему отображения профилей и интерфейс управления составом, вдохновившись эстетикой современных спортивных симуляторов.',
    sections: [
      {
        category: 'Интерфейс и Дизайн (UI/UX)',
        items: [
          'Полностью переработан дизайн профилей футболистов. Теперь при клике на игрока открывается роскошная центрированная карточка с эффектом "выхода" за границы, крупным игровым номером на фоне и стильной типографикой.',
          'Аватары менеджеров в Таблице Лидеров, Навигационном меню и Профиле получили "парящий" 3D-эффект: удалены ограничивающие рамки и фоны, добавлены тени и плавная анимация при наведении.',
          'Редизайн заглушек профилей: если фото менеджера не загружено, инициалы теперь гармонично вписываются в идеальный круг с фирменным градиентом.'
        ]
      },
      {
        category: 'Команда и Управление',
        items: [
          'Изменена логика взаимодействия с полем: вместо боковой панели используется фокусное всплывающее окно (Modal) с затемнением фона для максимального погружения.',
          'Кнопки назначения Капитана (C), Вице-капитана (V) и проведения трансферов эргономично перенесены в отдельный блок под новой карточкой футболиста.',
          'В карточку игрока интегрирован расширенный блок статистики: общее количество очков, сыгранных матчей и побед.',
          'Добавлен блок оценки формы: теперь в профиле отображаются результаты 3 последних матчей игрока (голы, ассисты, исход встречи).'
        ]
      },
      {
        category: 'База Данных и Оптимизация',
        items: [
          'Оптимизированы политики безопасности (RLS) в Supabase: устранена проблема рассинхронизации данных профилей и прав доступа в Лигах.',
          'Расширена архитектура клиента для бесшовной интеграции продвинутой спортивной статистики напрямую из внутреннего API.',
          'Очищен избыточный CSS-код в компонентах Navbar и Leaderboard, что улучшило производительность рендеринга списков.'
        ]
      }
    ]
  },
  // --- КОНЕЦ НОВОГО ПАТЧА ---

  // ... ДАЛЬШЕ ИДУТ ТВОИ СТАРЫЕ ПАТЧИ ОТ 25 ИЮЛЯ И Т.Д. ...
  // {
  //   version: 'v1.1.0',
  //   date: '25.07.2026',
  //   ...
  // }
];
}