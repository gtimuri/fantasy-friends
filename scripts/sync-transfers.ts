import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import path from 'path';

// Загружаем переменные окружения из .env в корне проекта
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const supabaseUrl = 'https://qslkygfonyhjxqfccwuz.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFzbGt5Z2ZvbnloanhxZmNjd3V6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQ2MzA2MTQsImV4cCI6MjEwMDIwNjYxNH0.buH42Q_IdZFWjSN7dzzCde6hfJ0HXi_8ws43b2jqOu4';
const supabase = createClient(supabaseUrl, supabaseKey);

const RAPIDAPI_KEY = '838cff68f2msh943854b4f7a0058p1a5ea0jsnce1bd692d69d';
const RAPIDAPI_HOST = 'sportapi7.p.rapidapi.com';

// Утилита для паузы (чтобы не словить Rate Limit 429)
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Функция нормализации названий команд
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

async function main() {
    console.log('Начинаем локальную синхронизацию трансферов...\n');

    // 1. Получаем все команды из БД
    const { data: teams, error: teamsError } = await supabase.from('teams').select('id, name');
    if (teamsError) {
        console.error('❌ Ошибка при загрузке команд:', teamsError.message);
        return;
    }

    // Создаем Map для быстрого поиска ID команды по ее нормализованному названию
    const teamMap = new Map(teams.map(t => [normalizeTeamName(t.name), t.id]));
    console.log(`✅ Загружено команд из БД: ${teams.length}`);

    // 2. Получаем всех игроков
    const { data: players, error: playersError } = await supabase.from('players').select('id, name, team_id');
    if (playersError) {
        console.error('❌ Ошибка при загрузке игроков:', playersError.message);
        return;
    }

    console.log(`✅ Загружено игроков для проверки: ${players.length}\n`);
    
    const updates = [];
    let errorCount = 0;

    // 3. Сверяем каждого игрока с API
    for (let i = 0; i < players.length; i++) {
        const player = players[i];
        
        try {
            const response = await fetch(`https://${RAPIDAPI_HOST}/api/v1/player/${player.id}`, {
                method: 'GET',
                headers: {
                    'x-rapidapi-key': RAPIDAPI_KEY,
                    'x-rapidapi-host': RAPIDAPI_HOST
                }
            });

            if (!response.ok) {
                console.warn(`[!] Ошибка API для ${player.name} (ID: ${player.id}) - Статус: ${response.status}`);
                errorCount++;
                continue;
            }

            const apiData = await response.json();
            const apiTeamName = apiData?.player?.team?.name;

            if (apiTeamName) {
                const normalizedApiName = normalizeTeamName(apiTeamName);
                const apiTeamId = teamMap.get(normalizedApiName);

                // Фиксируем трансфер, если ID команды в базе и в API отличаются
                if (apiTeamId && apiTeamId !== player.team_id) {
                    console.log(`🔄 ТРАНСФЕР: ${player.name} перешел в ${apiTeamName} (Новый ID: ${apiTeamId})`);
                    
                    updates.push({
                        id: player.id,
                        team_id: apiTeamId
                    });
                }
            }
        } catch (err) {
            console.error(`❌ Сбой при обработке игрока ${player.name}:`, err);
            errorCount++;
        }

        // Прогресс-бар в консоли (каждые 50 игроков)
        if ((i + 1) % 50 === 0) {
            console.log(`... Проверено ${i + 1} из ${players.length} игроков`);
        }

        // Задержка 300мс перед следующим запросом
        await delay(300); 
    }

    console.log(`\n📊 Итоги проверки:`);
    console.log(`- Проверено успешно: ${players.length - errorCount}`);
    console.log(`- Ошибок API: ${errorCount}`);
    console.log(`- Найдено трансферов: ${updates.length}`);

   // 4. Точечное обновление в БД
    if (updates.length > 0) {
        console.log(`\n⏳ Обновляем базу данных...`);
        let hasErrors = false;

        for (const update of updates) {
            const { error: updateError } = await supabase
                .from('players')
                .update({ team_id: update.team_id })
                .eq('id', update.id);

            if (updateError) {
                console.error(`❌ Ошибка при обновлении ID ${update.id}:`, updateError.message);
                hasErrors = true;
            }
        }

        if (!hasErrors) {
            console.log('✅ База данных успешно обновлена! Трансферы применены.');
        }
    } else {
        console.log('\n✅ Новых трансферов не найдено. База актуальна.');
    }
}

main().catch(console.error);