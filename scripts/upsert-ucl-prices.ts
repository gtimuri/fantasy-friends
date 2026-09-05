import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

// Подтягиваем ключи из .env.local или .env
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
    console.log('⏳ Читаем файл с ценами UCL для вставки новых игроков...');
    
    // Используем точное название твоего файла
    const fileName = 'UCL_PRICE_IMPORT_v1_5_2026-09-05 (2).csv';
    const csvPath = path.resolve(process.cwd(), fileName);
    
    if (!fs.existsSync(csvPath)) {
        console.error(`❌ Файл ${fileName} не найден в корне проекта!`);
        return;
    }

    const content = fs.readFileSync(csvPath, 'utf-8');
    const lines = content.split(/\r?\n/).filter(line => line.trim().length > 0);
    
    const headers = parseCSVLine(lines[0]);
    const cleanHeaders = headers.map(h => h.replace('\uFEFF', '').replace(/"/g, '').trim().toLowerCase());
    
    const idIdx = cleanHeaders.includes('player_id') ? cleanHeaders.indexOf('player_id') : cleanHeaders.indexOf('id');
    const priceIdx = cleanHeaders.indexOf('price');
    
    // Проверим, есть ли колонка price_locked в файле, чтобы сохранить ее тоже, если она есть
    const priceLockedIdx = cleanHeaders.indexOf('price_locked');

    if (idIdx === -1 || priceIdx === -1) {
        console.error('❌ В CSV не найдены колонки "id"/"player_id" или "price"!');
        return;
    }

    const rowsToInsert = [];
    for (let i = 1; i < lines.length; i++) {
        const cols = parseCSVLine(lines[i]);
        if (cols.length <= Math.max(idIdx, priceIdx)) continue;
        
        const id = parseInt(cols[idIdx].replace(/"/g, ''), 10);
        const price = parseFloat(cols[priceIdx].replace(/"/g, ''));
        
        let priceLocked = true; // По умолчанию делаем true, как на твоем скриншоте
        if (priceLockedIdx !== -1 && cols.length > priceLockedIdx) {
            const val = cols[priceLockedIdx].toLowerCase().replace(/"/g, '').trim();
            priceLocked = val === 'true';
        }
        
        if (!isNaN(id) && !isNaN(price)) {
            rowsToInsert.push({ 
                player_id: id, 
                league: 'ucl', 
                price: price,
                price_locked: priceLocked,
                total_points: 0 // Дефолтное значение
            });
        }
    }

    console.log(`🎯 Подготовлено ${rowsToInsert.length} записей. Выполняем UPSERT в таблицу player_league_data...`);

    let errorCount = 0;
    
    // Отправляем пачками по 100 запросов
    for (let i = 0; i < rowsToInsert.length; i += 100) {
        const chunk = rowsToInsert.slice(i, i + 100);
        
        // Используем upsert: если игрок есть - обновит цену, если нет - создаст
        const { error } = await supabase
            .from('player_league_data')
            .upsert(chunk, { onConflict: 'player_id, league' }); // Указываем составной ключ
            
        if (error) {
            console.error(`❌ Ошибка на строках ${i + 1}-${i + chunk.length}:`, error.message);
            errorCount++;
        }
        
        console.log(`...обработано ${Math.min(i + 100, rowsToInsert.length)} из ${rowsToInsert.length}`);
    }

    console.log(`\n✅ Успешно завершено! Ошибок: ${errorCount}`);
    console.log(`Проверь таблицу player_league_data в Supabase — игроки Славии должны были появиться.`);
}

main().catch(console.error);