import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY! 
);

// ДОБАВЛЕНО: Та самая функция из sync-fixtures, которая конвертирует 
// строковый ID от RapidAPI в числовой ID для вашей базы данных.
const generateNumericId = (str: string) => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
    hash |= 0; 
  }
  return Math.abs(hash); 
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get('token');

  if (token !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Доступ запрещен' }, { status: 401 });
  }

  try {
    const response = await fetch('https://premier-league-api-2026-2027.p.rapidapi.com/getMatches', {
      method: 'GET',
      headers: {
        'x-rapidapi-host': 'premier-league-api-2026-2027.p.rapidapi.com',
        'x-rapidapi-key': process.env.RAPIDAPI_KEY!,
      },
      cache: 'no-store' 
    });
    
    const apiData = await response.json();
    
    if (!apiData.success || !apiData.data) {
      throw new Error('Некорректный ответ от RapidAPI');
    }

    const today = new Date().toISOString().split('T')[0]; 
    
    const activeMatches = apiData.data.filter((match: any) => {
      const matchStatus = match.statusText?.toLowerCase();
      return match.kickoff.startsWith(today) || 
             matchStatus === 'in progress' || 
             matchStatus === 'finished' || 
             matchStatus === 'full time';
    });

    if (activeMatches.length === 0) {
      return NextResponse.json({ 
        success: true, 
        message: 'Нет активных матчей для синхронизации в данный момент.' 
      });
    }

    let updatedCount = 0;

    for (const apiMatch of activeMatches) {
      const statusText = apiMatch.statusText?.toLowerCase();
      let localStatus = 'NS'; 
      
      if (statusText === 'in progress' || apiMatch.status === 2) { 
        localStatus = 'LIVE';
      } else if (statusText === 'finished' || statusText === 'full time' || apiMatch.status === 3) {
        localStatus = 'FT';
      }

      // ДОБАВЛЕНО: Превращаем строковый ID из API в числовой, как при создании
      const rawApiId = apiMatch.matchId || apiMatch.id;
      const numericMatchId = generateNumericId(String(rawApiId));

      const { error } = await supabase
        .from('fixtures')
        .update({
          home_score: apiMatch.scoreHome ?? null,
          away_score: apiMatch.scoreAway ?? null,
          status: localStatus,
        })
        // ИЗМЕНЕНО: Ищем по стандартной колонке 'id', сравнивая с сгенерированным числом
        .eq('id', numericMatchId);

      if (error) {
        console.error(`Ошибка при обновлении матча (API ID: ${rawApiId} -> DB ID: ${numericMatchId}):`, error.message);
      } else {
        updatedCount++;
      }
    }

    return NextResponse.json({ 
      success: true, 
      message: `Успешно синхронизировано матчей: ${updatedCount} из ${activeMatches.length}` 
    });

  } catch (error: any) {
    console.error('Критическая ошибка синхронизации API:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}