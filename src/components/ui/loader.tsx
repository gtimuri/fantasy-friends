'use client';

import { cn } from '@/lib/utils';

interface LoaderProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string;
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg';
}

export default function Loader({ title = 'Загрузка данных...', subtitle = 'Пожалуйста, подождите', size = 'md', className, ...props }: LoaderProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-5 p-6 text-center', className)} role="status" {...props}>
      <div className={cn('relative flex items-center justify-center rounded-full border border-[#bfe5a2]/30 bg-[#102019]/90 shadow-[0_0_45px_#90dd6530]', size === 'sm' ? 'h-16 w-16' : size === 'lg' ? 'h-28 w-28' : 'h-20 w-20')}>
        <span className="absolute inset-1 animate-spin rounded-full border-2 border-transparent border-t-[#c7fa83] motion-reduce:animate-none" />
        <img src="/logo.png" alt="" className="h-auto w-3/5 object-contain" />
      </div>
      <div className="max-w-72 space-y-2">
        <p className={cn('font-black uppercase tracking-[0.12em] text-white', size === 'sm' ? 'text-sm' : 'text-lg')}>{title}</p>
        <p className="text-sm leading-relaxed text-slate-300">{subtitle}</p>
      </div>
    </div>
  );
}
