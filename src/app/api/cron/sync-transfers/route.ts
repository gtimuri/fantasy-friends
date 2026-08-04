export const dynamic = 'force-dynamic';
import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY! 
);

const RAPIDAPI_KEY = process.env.RAPIDAPI_KEY!;
const RAPIDAPI_HOST = 'sportapi7.p.rapidapi.com';

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export async function GET() {
    try {
        const { data: teams, error: teamsError } = await supabase.from('teams').select('id, name');
        
        if (teamsError || !teams) throw teamsError;

        let totalPlayersUpdated = 0;

        for (const team of teams) {
            const response = await fetch(`https://${RAPIDAPI_HOST}/api/v1/team/${team.id}/players`, {
                method: 'GET',
                headers: {
                    'x-rapidapi-key': RAPIDAPI_KEY,
                    'x-rapidapi-host': RAPIDAPI_HOST
                }
            });

            if (response.ok) {
                const apiData = await response.json();
                const playersArray = apiData?.players || []; 
                
                // В API массив может состоять из объектов { player: { id: ... } } или напрямую { id: ... }
                // Используем безопасное извлечение ID
                const playerIds = playersArray.map((p: any) => p.player?.id || p.id).filter(Boolean);

                if (playerIds.length > 0) {
                    // Обновляем команду и дату синхронизации одним запросом для всего состава
                    const { data: updatedData, error: updateError } = await supabase
                        .from('players')
                        .update({ 
                            team_id: team.id, 
                            last_synced_at: new Date().toISOString() 
                        })
                        .in('id', playerIds)
                        .select('id');
                        
                    if (updateError) {
                        console.error(`Ошибка обновления БД для команды ${team.name}:`, updateError);
                    } else if (updatedData) {
                        totalPlayersUpdated += updatedData.length;
                    }
                }
            } else {
                console.error(`Ошибка API при запросе состава ${team.name}. Статус: ${response.status}`);
            }

            // Пауза 300 мс для защиты от блокировки по rate-limit
            await delay(300); 
        }

        return NextResponse.json({
            message: 'Синхронизация составов успешно завершена',
            teams_checked: teams.length,
            players_updated: totalPlayersUpdated
        });

    } catch (error) {
        console.error('Критическая ошибка синхронизации:', error);
        return NextResponse.json({ error: 'Ошибка сервера' }, { status: 500 });
    }
}