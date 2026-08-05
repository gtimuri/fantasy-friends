'use client';

import { ReactNode } from 'react';

export function GradientWaveText({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <>
      <span
        className={`inline-block bg-gradient-to-r from-[#00e676] via-white to-[#00e676] bg-[length:200%_auto] bg-clip-text text-transparent ${className}`}
        style={{
          animation: 'wave 3s linear infinite',
        }}
      >
        {children}
      </span>
      {/* Встроенные стили для анимации волны, чтобы не трогать глобальный конфиг Tailwind */}
      <style dangerouslySetInnerHTML={{
        __html: `
          @keyframes wave {
            to {
              background-position: 200% center;
            }
          }
        `
      }} />
    </>
  );
}