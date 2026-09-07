'use client';

import { Suspense } from 'react';
import LeaderboardSystemV2 from '@/components/LeaderboardSystemV2';

export default function LeaguesPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#050b14]" />}>
      <LeaderboardSystemV2 />
    </Suspense>
  );
}
