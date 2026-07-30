export const dynamic = 'force-dynamic';
import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

// Берем ключи из переменных окружения Vercel! Никаких реальных ключей в тексте кода.
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY! 
);

const RAPIDAPI_KEY = process.env.RAPIDAPI_KEY!;
const RAPIDAPI_HOST = 'sportapi7.p.rapidapi.com';

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const normalizeTeamName = (name: string) => {
    if (!name) return '';
    const lower = name.toLowerCase().trim();
    const aliases: Record<string, string> = {
        'manchester utd': 'manchester united',
        'man utd': 'manchester united',
        'manchester': 'manchester city',
        'spurs': 'tottenham hotspur',
        'tottenham': 'tottenham hotspur',
        'nottingham': 'nottingham forest',
        'ipswich': 'ipswich town',
        'brighton': 'brighton & hove albion',
        'newcastle': 'newcastle united',
        'leeds': 'leeds united',
        'hull': 'hull city',
        'coventry': 'coventry city',
        'liverpool': 'liverpool fc',
        'aston villa': 'aston villa'
    };
    return aliases[lower] || lower;
};

// Vercel Cron всегда использует метод GET
export async function GET() {
    try {
        // 1. Получаем команды
        const { data: teams } = await supabase.from('teams').select('id, name');
        const teamMap = new Map(teams?.map(t => [normalizeTeamName(t.name), t.id]) || []);

        // 2. Берем только 20 игроков с самой старой датой проверки
        const { data: players, error: playersError } = await supabase
            .from('players')
            .select('id, name, team_id')
            .order('last_synced_at', { ascending: true })
            .limit(700);

        if (playersError || !players) throw playersError;

        const updates = [];
        const checkedIds = []; 

        for (const player of players) {
            checkedIds.push(player.id);

            const response = await fetch(`https://${RAPIDAPI_HOST}/api/v1/player/${player.id}`, {
                method: 'GET',
                headers: {
                    'x-rapidapi-key': RAPIDAPI_KEY,
                    'x-rapidapi-host': RAPIDAPI_HOST
                }
            });

            if (response.ok) {
                const apiData = await response.json();
                const apiTeamName = apiData?.player?.team?.name;

                if (apiTeamName) {
                    const normalizedApiName = normalizeTeamName(apiTeamName);
                    const apiTeamId = teamMap.get(normalizedApiName);

                    if (apiTeamId && apiTeamId !== player.team_id) {
                        updates.push({ id: player.id, team_id: apiTeamId });
                    }
                }
            }
            await delay(300); // Сохраняем паузу для лимитов API
        }

        // 3. Записываем трансферы, если они нашлись
        for (const update of updates) {
            await supabase.from('players').update({ team_id: update.team_id }).eq('id', update.id);
        }

        // 4. Важный шаг: отправляем эту двадцатку в "конец очереди", обновляя им время
        if (checkedIds.length > 0) {
            await supabase
                .from('players')
                .update({ last_synced_at: new Date().toISOString() })
                .in('id', checkedIds);
        }

        return NextResponse.json({
            message: 'Партия игроков успешно проверена',
            checked_count: checkedIds.length,
            transfers_found: updates.length
        });

    } catch (error) {
        console.error('Ошибка синхронизации:', error);
        return NextResponse.json({ error: 'Ошибка сервера' }, { status: 500 });
    }
}