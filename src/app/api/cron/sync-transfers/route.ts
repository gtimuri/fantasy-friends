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

        let totalUpdated = 0;
        let totalInserted = 0;

        for (const team of teams) {
            // Запрашиваем данные на русском языке
            const response = await fetch(`https://${RAPIDAPI_HOST}/api/v1/team/${team.id}/players?locale=ru`, {
                method: 'GET',
                headers: {
                    'x-rapidapi-key': RAPIDAPI_KEY,
                    'x-rapidapi-host': RAPIDAPI_HOST,
                    'Accept-Language': 'ru-RU'
                }
            });

            if (response.ok) {
                const apiData = await response.json();
                const playersArray = apiData?.players || []; 
                
                const playerIds = playersArray.map((p: any) => p.player?.id).filter(Boolean);

                if (playerIds.length > 0) {
                    // 1. Узнаем, кто из игроков состава уже есть в базе
                    const { data: existingPlayers } = await supabase
                        .from('players')
                        .select('id')
                        .in('id', playerIds);
                        
                    const existingIds = existingPlayers?.map(p => p.id) || [];
                    
                    // 2. Находим новых игроков, которых еще нет в базе
                    const newPlayersData = playersArray
                        .filter((p: any) => p.player?.id && !existingIds.includes(p.player.id))
                        .map((p: any) => {
                            const pl = p.player;
                            return {
                                id: pl.id,
                                team_id: team.id,
                                // Берем русское имя. Если API его не вернул — берем стандартное английское
                                name: pl.fieldTranslations?.nameTranslation?.ru || pl.name || 'Unknown',
                                short_name: pl.fieldTranslations?.shortNameTranslation?.ru || pl.shortName || pl.name,
                                slug: pl.slug || '',
                                // Берем первую букву позиции (например, G, D, M, F). Если нет — ставим M.
                                position: pl.position ? pl.position.charAt(0).toUpperCase() : 'M',
                                jersey_number: pl.jerseyNumber || pl.shirtNumber || null,
                                price: 5.0, // Дефолтная цена для новых игроков
                                last_synced_at: new Date().toISOString()
                            };
                        });

                    // 3. Обновляем команду тем, кто уже есть в базе
                    if (existingIds.length > 0) {
                        const { data: updatedData } = await supabase
                            .from('players')
                            .update({ 
                                team_id: team.id, 
                                last_synced_at: new Date().toISOString() 
                            })
                            .in('id', existingIds)
                            .select('id');
                        
                        if (updatedData) totalUpdated += updatedData.length;
                    }

                    // 4. Добавляем новых игроков в базу
                    if (newPlayersData.length > 0) {
                        const { data: insertedData, error: insertError } = await supabase
                            .from('players')
                            .insert(newPlayersData)
                            .select('id');
                            
                        if (insertError) {
                            console.error(`Ошибка вставки игроков для команды ${team.name}:`, insertError);
                        } else if (insertedData) {
                            totalInserted += insertedData.length;
                        }
                    }
                }
            } else {
                console.error(`Ошибка API для команды ${team.name}. Статус: ${response.status}`);
            }

            await delay(300); 
        }

        return NextResponse.json({
            message: 'Синхронизация составов успешно завершена',
            teams_checked: teams.length,
            players_updated: totalUpdated,
            players_inserted: totalInserted
        });

    } catch (error) {
        console.error('Критическая ошибка:', error);
        return NextResponse.json({ error: 'Ошибка сервера' }, { status: 500 });
    }
}