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

const translateInjuryReason = (reason: string | null): string | null => {
    if (!reason) return null;
    
    const dict: Record<string, string> = {
        'muscle injury': 'Мышечная травма',
        'knee injury': 'Травма колена',
        'cruciate ligament injury': 'Разрыв крестообразных связок',
        'knock injury': 'Микротравма',
        'thigh injury': 'Травма бедра',
        'hamstring injury': 'Травма задней поверхности бедра',
        'ankle injury': 'Травма голеностопа',
        'physical discomfort': 'Физический дискомфорт',
        'groin injury': 'Травма паха',
        'calf injury': 'Травма икроножной мышцы',
        'meniscus injury': 'Травма мениска',
        'shoulder injury': 'Травма плеча',
        'back injury': 'Травма спины',
        'achilles tendon injury': 'Травма ахилла',
        'foot injury': 'Травма стопы',
        'unknown': 'Причина неизвестна',
        'leg injury': 'Травма ноги',
        'ligament injury': 'Травма связок',
        'shin injury': 'Травма голени',
        'hip injury': 'Травма тазобедренного сустава',
        'strain injury': 'Растяжение',
        'rib injury': 'Травма ребер',
        'wrist injury': 'Травма запястья',
        'broken foot': 'Перелом стопы',
        'elbow injury': 'Травма локтя',
        'illness': 'Болезнь',
        'heart problems': 'Проблемы с сердцем',
        'contusion': 'Ушиб',
        'concussion': 'Сотрясение',
        'virus': 'Вирус'
    };

    const lower = reason.toLowerCase().trim();
    return dict[lower] || reason; 
};

export async function GET() {
    try {
        const { data: teams, error: teamsError } = await supabase.from('teams').select('id, name');
        if (teamsError || !teams) throw teamsError;

        let totalUpdated = 0;
        let totalInserted = 0;
        let totalRemoved = 0;

        for (const team of teams) {
            // УБРАЛИ параметр ?locale=ru и заголовок Accept-Language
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
                
                const playerIds = playersArray.map((p: any) => p.player?.id).filter(Boolean);

                if (playerIds.length > 0) {
                    
                    const { data: currentDbPlayers } = await supabase
                        .from('players')
                        .select('id')
                        .eq('team_id', team.id);
                        
                    const currentDbPlayerIds = currentDbPlayers?.map(p => p.id) || [];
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

                    const { data: existingPlayers } = await supabase
                        .from('players')
                        .select('id')
                        .in('id', playerIds);
                        
                    const existingIds = existingPlayers?.map(p => p.id) || [];
                    
                    if (existingIds.length > 0) {
                        const updates = playersArray
                            .filter((p: any) => p.player?.id && existingIds.includes(p.player.id))
                            .map((p: any) => {
                                const pl = p.player;
                                return {
                                    id: pl.id,
                                    team_id: team.id,
                                    injury_status: pl.injury?.status || null,
                                    injury_reason: translateInjuryReason(pl.injury?.reason),
                                    injury_return_date: pl.injury?.endDateTimestamp ? new Date(pl.injury.endDateTimestamp * 1000).toISOString() : null,
                                    injury_updated_at: pl.injury?.updateDateTimestamp ? new Date(pl.injury.updateDateTimestamp * 1000).toISOString() : null,
                                    last_synced_at: new Date().toISOString()
                                };
                            });

                        const { data: updatedData, error: updateError } = await supabase
                            .from('players')
                            .upsert(updates, { onConflict: 'id' })
                            .select('id');
                            
                        if (updateError) {
                            console.error(`Ошибка обновления игроков для команды ${team.name}:`, updateError);
                        } else if (updatedData) {
                            totalUpdated += updatedData.length;
                        }
                    }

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
                                injury_status: pl.injury?.status || null,
                                injury_reason: translateInjuryReason(pl.injury?.reason),
                                injury_return_date: pl.injury?.endDateTimestamp ? new Date(pl.injury.endDateTimestamp * 1000).toISOString() : null,
                                injury_updated_at: pl.injury?.updateDateTimestamp ? new Date(pl.injury.updateDateTimestamp * 1000).toISOString() : null,
                                last_synced_at: new Date().toISOString()
                            };
                        });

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
            message: 'Синхронизация составов и травм успешно завершена',
            teams_checked: teams.length,
            players_updated: totalUpdated,
            players_inserted: totalInserted,
            players_removed: totalRemoved
        });

    } catch (error) {
        console.error('Критическая ошибка:', error);
        return NextResponse.json({ error: 'Ошибка сервера' }, { status: 500 });
    }
}