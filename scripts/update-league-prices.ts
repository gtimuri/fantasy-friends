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

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY; 

if (!supabaseUrl || !supabaseKey) {
    console.error('❌ ОШИБКА: Ключи Supabase не найдены в файлах .env!');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

function parseCSVLine(text: string) {
    const result = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
        if (text[i] === '"') {
            inQuotes = !inQuotes;
        } else if (text[i] === ',' && !inQuotes) {
            result.push(cur.trim());
            cur = '';
        } else {
            cur += text[i];
        }
    }
    result.push(cur.trim());
    return result;
}

async function main() {
    console.log('⏳ Читаем новый файл с ценами и лигами...');
    
    const fileName = 'player_league_data_FINAL_EPL_UCL_PRICE_LOCK_v1_4_2026-09-03.csv';
    const csvPath = path.resolve(process.cwd(), fileName);
    
    if (!fs.existsSync(csvPath)) {
        console.error(`❌ Файл ${fileName} не найден в корне проекта!`);
        return;
    }

    const content = fs.readFileSync(csvPath, 'utf-8');
    const lines = content.split(/\r?\n/).filter(line => line.trim().length > 0);
    
    const headers = parseCSVLine(lines[0]);
    const cleanHeaders = headers.map(h => h.replace('\uFEFF', '').replace(/"/g, '').trim().toLowerCase());
    
    // Ищем индексы нужных колонок
    const idIdx = cleanHeaders.includes('player_id') ? cleanHeaders.indexOf('player_id') : cleanHeaders.indexOf('id');
    const priceIdx = cleanHeaders.indexOf('price');
    const leagueIdx = cleanHeaders.indexOf('league');

    if (idIdx === -1 || priceIdx === -1 || leagueIdx === -1) {
        console.error('❌ В CSV не найдены колонки "id"/"player_id", "price" или "league"!');
        console.log('Доступные колонки:', cleanHeaders);
        return;
    }

    const updates = [];
    for (let i = 1; i < lines.length; i++) {
        const cols = parseCSVLine(lines[i]);
        if (cols.length <= Math.max(idIdx, priceIdx, leagueIdx)) continue;
        
        const id = parseInt(cols[idIdx].replace(/"/g, ''), 10);
        const price = parseFloat(cols[priceIdx].replace(/"/g, ''));
        const league = cols[leagueIdx].replace(/"/g, '').toLowerCase();
        
        if (!isNaN(id) && !isNaN(price) && league) {
            updates.push({ id, price, league });
        }
    }

    console.log(`🎯 Найдено ${updates.length} записей с ценами. Отправляем в Supabase...`);

    let errorCount = 0;
    
    for (let i = 0; i < updates.length; i += 50) {
        const chunk = updates.slice(i, i + 50);
        
        const promises = chunk.map(u => 
            supabase
              .from('player_league_data')
              .update({ price: u.price })
              // Теперь мы строго идентифицируем запись по связке Игрок + Лига
              .eq('player_id', u.id)
              .eq('league', u.league) 
        );
        
        const results = await Promise.all(promises);
        results.forEach(r => {
            if (r.error) {
                console.error('Ошибка обновления:', r.error);
                errorCount++;
            }
        });
        
        console.log(`...обновлено ${Math.min(i + 50, updates.length)} из ${updates.length}`);
    }

    console.log(`\n✅ Успешно завершено! Ошибок: ${errorCount}`);
}

main().catch(console.error);