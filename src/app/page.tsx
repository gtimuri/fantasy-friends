'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';

export default function HomePage() {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [impact, setImpact] = useState(false);

  function finish() {
    video.current?.pause();
    setPlaying(false);
    setImpact(false);
  }

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const clip = video.current;
    if (!clip || motion.matches) return;
    clip.play().catch(finish);
    motion.addEventListener('change', finish);
    const timeout = window.setTimeout(finish, 6500);
    return () => {
      motion.removeEventListener('change', finish);
      clearTimeout(timeout);
    };
  }, []);

  return (
    <div className="landing -mt-[68px] lg:-mt-[72px]">
      <header className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm font-bold">
          <img src="/logo.png" alt="" width="50" /> Fantasy & Friends
        </span>
        <Link href="/auth" className="action">Войти</Link>
      </header>
      <div className="landing-art">
        <video
          ref={video} muted playsInline preload="none" aria-hidden="true"
          src="/intro.mp4" className={playing ? 'opacity-100' : 'opacity-0'}
          onPlaying={() => setPlaying(true)} onEnded={finish} onError={finish}
          onTimeUpdate={({ currentTarget: { currentTime } }) => {
            setImpact(currentTime >= 3.93 && currentTime < 4.62);
            if (currentTime >= 4.75) finish();
          }}
        />
        {impact && <strong className="display impact" aria-hidden="true">SIUUU!</strong>}
        {playing && <button className="skip" onClick={finish}>Пропустить →</button>}
      </div>
      <div className="landing-copy">
        <h1>Фэнтези-<br /><span>футбол</span></h1>
        <p>Собери состав в АПЛ или Лиге чемпионов. Набирай очки и соревнуйся с друзьями.</p>
        <Link href="/auth" className="action gap-3">Участвовать <ArrowRight size={20} /></Link>
      </div>
    </div>
  );
}
