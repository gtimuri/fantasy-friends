import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

const envLocal = path.resolve(process.cwd(), '.env.local');
const envGlobal = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envLocal)) {
    dotenv.config({ path: envLocal });
} else {
    dotenv.config({ path: envGlobal });
}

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
    return dict[reason.toLowerCase().trim()] || reason; 
};

async function main() {
    console.log('🔄 Запускаем полную проверку травм по ВСЕМ игрокам в базе...\n');
    
    // Берем вообще всех игроков у которых есть клуб
    const { data: players, error } = await supabase
        .from('players')
        .select('id, name')
        .not('team_id', 'is', null);

    if (error || !players) {
        console.error('❌ Ошибка загрузки игроков:', error);
        return;
    }

    console.log(`✅ Всего игроков для проверки: ${players.length}\n`);
    
    let updatedInjuriesCount = 0;
    let clearedInjuriesCount = 0;
    let errors = 0;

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
                errors++;
                await delay(1000);
                continue;
            }

            const apiData = await response.json();
            const pl = apiData?.player;

            if (pl) {
                const injuryStatus = pl.injury?.status || null; // например 'out' или null
                const injuryReason = translateInjuryReason(pl.injury?.reason);
                const returnDate = pl.injury?.endDateTimestamp ? new Date(pl.injury.endDateTimestamp * 1000).toISOString() : null;

                // Обновляем статус травмы в базе для каждого игрока
                const { error: updateError } = await supabase
                    .from('players')
                    .update({
                        injury_status: injuryStatus,
                        injury_reason: injuryReason,
                        injury_return_date: returnDate,
                        last_synced_at: new Date().toISOString()
                    })
                    .eq('id', player.id);
                
                if (!updateError) {
                    if (injuryStatus === 'out') {
                        console.log(`🏥 Найдена травма: ${player.name} (${injuryReason || 'Out'})`);
                        updatedInjuriesCount++;
                    }
                }
            }
        } catch (err) {
            errors++;
        }

        // Вывод прогресса каждые 50 игроков
        if ((i + 1) % 50 === 0) {
            console.log(`⏳ Проверено ${i + 1} / ${players.length}...`);
        }

        await delay(1200); // Пауза для соблюдения лимитов RapidAPI
    }

    console.log(`\n🎉 Полная проверка завершена!`);
    console.log(`- Актуальных травм найдено/обновлено: ${updatedInjuriesCount}`);
    console.log(`- Ошибок запросов: ${errors}`);
}

main().catch(console.error);