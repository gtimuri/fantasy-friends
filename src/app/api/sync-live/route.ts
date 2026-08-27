import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY! 
);

const apiOptions = {
  headers: {
    'x-rapidapi-host': 'sportapi7.p.rapidapi.com',
    'x-rapidapi-key': process.env.RAPIDAPI_KEY!,
  },
};

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get('token');
  if (token !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Доступ запрещен' }, { status: 401 });
  }

  try {
    const { data: fixtures, error: fixturesError } = await supabase
      .from('fixtures')
      .select('id, start_time, status');
    if (fixturesError) throw fixturesError;

    const now = Date.now();
    const activeFixtures = (fixtures || []).filter((fixture) => {
      const startTime = new Date(fixture.start_time).getTime();
      return startTime >= now - 48 * 60 * 60 * 1000 && startTime <= now + 24 * 60 * 60 * 1000;
    });

    let updatedCount = 0;
    for (const fixture of activeFixtures) {
      const response = await fetch(
        `https://sportapi7.p.rapidapi.com/api/v1/event/${fixture.id}`,
        { ...apiOptions, cache: 'no-store' }
      );
      if (!response.ok) continue;

      const data = await response.json();
      const event = data.event;
      if (!event) continue;

      const status = event.status?.type === 'finished' ? 'FT' : event.status?.type || fixture.status;
      const { error: updateError } = await supabase
        .from('fixtures')
        .update({
          home_score: event.homeScore?.current ?? null,
          away_score: event.awayScore?.current ?? null,
          status,
        })
        .eq('id', fixture.id);
      if (updateError) throw updateError;
      updatedCount++;
    }

    return NextResponse.json({ success: true, message: `SportAPI7: обновлено матчей: ${updatedCount}` });
  } catch (error: any) {
    console.error('Ошибка live-синхронизации SportAPI7:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}