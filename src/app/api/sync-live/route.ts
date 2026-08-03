import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// Инициализируем Supabase (тут нужен SERVICE_ROLE_KEY, чтобы писать в БД в обход RLS)
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY! // Обратите внимание, нужен секретный ключ
);

export async function GET(request: Request) {
  // 1. Проверяем секретный токен, чтобы кто угодно не мог запустить скрипт
  const { searchParams } = new URL(request.url);
  const token = searchParams.get('token');
  
  if (token !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    // 2. Делаем запрос к RapidAPI (например, к SportAPI7)
    const res = await fetch('https://sportapi7.p.rapidapi.com/api/v1/fixtures/live', {
      headers: {
        'X-RapidAPI-Key': process.env.RAPIDAPI_KEY!,
        'X-RapidAPI-Host': 'sportapi7.p.rapidapi.com'
      }
    });
    const liveData = await res.json();

    // 3. Если есть живые матчи, обновляем нашу базу Supabase
    if (liveData && liveData.matches) {
      for (const match of liveData.matches) {
        await supabase
          .from('fixtures')
          .update({
            home_score: match.home_score,
            away_score: match.away_score,
            status: match.status // 'LIVE', 'HT', 'FT'
          })
          .eq('api_id', match.id); // Обновляем по ID матча из API
      }
    }

    return NextResponse.json({ success: true, message: 'Live матчи обновлены!' });
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Ошибка обновления' }, { status: 500 });
  }
}