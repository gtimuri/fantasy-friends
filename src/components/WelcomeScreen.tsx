'use client';

import { useState, useEffect } from 'react';
import { GradientWaveText } from "@/components/ui/gradient-wave-text";

export default function WelcomeScreen() {
  const [isVisible, setIsVisible] = useState(true);
  const [isRendered, setIsRendered] = useState(true);

  useEffect(() => {
    // Ждем 1.5 секунды, затем начинаем плавно скрывать экран (меняем opacity)
    const fadeOutTimer = setTimeout(() => {
      setIsVisible(false);
    }, 1500);

    // Через 2 секунды полностью удаляем компонент, чтобы он не перекрывал клики по сайту
    const removeTimer = setTimeout(() => {
      setIsRendered(false);
    }, 2000);

    return () => {
      clearTimeout(fadeOutTimer);
      clearTimeout(removeTimer);
    };
  }, []);

  // Если время вышло, вообще ничего не рендерим
  if (!isRendered) return null;

  return (
    <div 
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-[#060709] transition-opacity duration-500 ease-in-out ${
        isVisible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <GradientWaveText className="text-3xl md:text-5xl font-black tracking-widest uppercase">
        FANTASY & FRIENDS
      </GradientWaveText>
    </div>
  );
}