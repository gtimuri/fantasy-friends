export const dynamic = 'force-dynamic';
import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { isCronAuthorized } from '@/lib/cron-auth';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY! 
);

const RAPIDAPI_KEY = process.env.RAPIDAPI_KEY!;
const RAPIDAPI_HOST = 'sportapi7.p.rapidapi.com';

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export async function GET(request: Request) {
    if (!isCronAuthorized(request)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    try {
        const { data: teams, error: teamsError } = await supabase.from('teams').select('id, name');
        
        if (teamsError || !teams) throw teamsError;

        let totalUpdated = 0;
        let totalInserted = 0;
        let totalRemoved = 0; // Счетчик тех, кто покинул клубы

        for (const team of teams) {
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
                    // === 1. ОТВЯЗЫВАЕМ УШЕДШИХ ИГРОКОВ (Спенс, Филлипс и т.д.) ===
                    const { data: currentDbPlayers } = await supabase
                        .from('players')
                        .select('id')
                        .eq('team_id', team.id);
                        
                    const currentDbPlayerIds = currentDbPlayers?.map(p => p.id) || [];
                    
                    // Игроки, которые есть в нашей БД в этой команде, но их нет в свежем API
                    const departedPlayerIds = currentDbPlayerIds.filter(id => !playerIds.includes(id));
                    
                    if (departedPlayerIds.length > 0) {
                        const { data: removedData } = await supabase
                            .from('players')
                            .update({ 
                                team_id: null, 
                                last_synced_at: new Date().toISOString() 
                            })
                            .in('id', departedPlayerIds)
                            .select('id');
                            
                        if (removedData) totalRemoved += removedData.length;
                    }
                    // ==============================================================

                    // 2. Узнаем, кто из игроков состава уже есть в базе (чтобы обновить)
                    const { data: existingPlayers } = await supabase
                        .from('players')
                        .select('id')
                        .in('id', playerIds);
                        
                    const existingIds = existingPlayers?.map(p => p.id) || [];
                    
                    // 3. Находим новых игроков, которых еще нет в базе
                    const newPlayersData = playersArray
                        .filter((p: any) => p.player?.id && !existingIds.includes(p.player.id))
                        .map((p: any) => {
                            const pl = p.player;
                            return {
                                id: pl.id,
                                team_id: team.id,
                                name: pl.fieldTranslations?.nameTranslation?.ru || pl.name || 'Unknown',
                                short_name: pl.fieldTranslations?.shortNameTranslation?.ru || pl.shortName || pl.name,
                                slug: pl.slug || '',
                                position: pl.position ? pl.position.charAt(0).toUpperCase() : 'M',
                                jersey_number: pl.jerseyNumber || pl.shirtNumber || null,
                                price: 5.0, 
                                last_synced_at: new Date().toISOString()
                            };
                        });

                    // 4. Обновляем команду тем, кто уже есть в базе
                    if (existingIds.length > 0) {
                        const refreshedNames = playersArray
                            .filter((p: any) => p.player?.id && existingIds.includes(p.player.id))
                            .map((p: any) => ({
                                id: p.player.id,
                                name: p.player.fieldTranslations?.nameTranslation?.ru || p.player.name,
                                short_name: p.player.fieldTranslations?.shortNameTranslation?.ru || p.player.shortName || p.player.name,
                                team_id: team.id,
                                last_synced_at: new Date().toISOString(),
                            }));
                        const { data: updatedData } = await supabase
                            .from('players')
                            .upsert(refreshedNames, { onConflict: 'id' })
                            .select('id');
                        
                        if (updatedData) totalUpdated += updatedData.length;
                    }

                    // 5. Добавляем новых игроков в базу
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
            players_inserted: totalInserted,
            players_removed: totalRemoved // Выводим сколько игроков покинули клубы
        });

    } catch (error) {
        console.error('Критическая ошибка:', error);
        return NextResponse.json({ error: 'Ошибка сервера' }, { status: 500 });
    }
}