import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

// Подтягиваем ключи из .env или .env.local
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
    console.log('Начинаем точечную проверку травмированных игроков...\n');
    
    // БЕРЕМ ТОЛЬКО ТЕХ, КТО УЖЕ ИМЕЕТ СТАТУС 'out'
    const { data: players, error } = await supabase
        .from('players')
        .select('id, name')
        .eq('injury_status', 'out');

    if (error || !players) {
        console.error('❌ Ошибка загрузки игроков из БД:', error);
        return;
    }

    console.log(`✅ Найдено травмированных игроков для проверки: ${players.length}\n`);
    
    let updatedCount = 0;
    let errorCount = 0;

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
                await delay(1500);
                continue;
            }

            const apiData = await response.json();
            const pl = apiData?.player;

            if (pl) {
                const injuryStatus = pl.injury?.status || null;
                const injuryReason = translateInjuryReason(pl.injury?.reason);
                const returnDate = pl.injury?.endDateTimestamp ? new Date(pl.injury.endDateTimestamp * 1000).toISOString() : null;

                const { error: updateError } = await supabase
                    .from('players')
                    .update({
                        injury_status: injuryStatus,
                        injury_reason: injuryReason,
                        injury_return_date: returnDate,
                        last_synced_at: new Date().toISOString()
                    })
                    .eq('id', player.id);
                
                if (updateError) {
                    console.error(`❌ Ошибка обновления в БД для ${player.name}:`, updateError.message);
                } else {
                    // Логируем только тех, кто выздоровел
                    if (!injuryStatus) {
                        console.log(`🏥 ${player.name} восстановился от травмы!`);
                    }
                    updatedCount++;
                }
            }
        } catch (err) {
            console.error(`❌ Сбой при обработке профиля ${player.name}:`, err);
            errorCount++;
        }

        await delay(1500); 
    }

    console.log(`\n📊 Итоги точечной проверки:`);
    console.log(`- Успешно проверено профилей: ${updatedCount}`);
    console.log(`- Ошибок API: ${errorCount}`);
}

main().catch(console.error);