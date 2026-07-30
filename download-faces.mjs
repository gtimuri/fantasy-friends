import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';

const SUPABASE_URL = 'https://qslkygfonyhjxqfccwuz.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFzbGt5Z2ZvbnloanhxZmNjd3V6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQ2MzA2MTQsImV4cCI6MjEwMDIwNjYxNH0.buH42Q_IdZFWjSN7dzzCde6hfJ0HXi_8ws43b2jqOu4';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
const FOLDER_PATH = path.join(process.cwd(), 'public', 'players');

// Создаем папку, если ее нет
if (!fs.existsSync(FOLDER_PATH)) {
  fs.mkdirSync(FOLDER_PATH, { recursive: true });
}

async function startSync() {
  console.log('Начинаем загрузку фото...');

  // 1. Получаем всех игроков из БД
  const { data: players, error } = await supabase.from('players').select('id');
  if (error) return console.error('Ошибка при запросе к БД:', error);

  console.log(`Найдено игроков: ${players.length}`);

  // 2. Проходимся по каждому игроку
  for (let i = 0; i < players.length; i++) {
    const playerId = players[i].id;
    const filePath = path.join(FOLDER_PATH, `${playerId}.png`);

    // Если фото уже скачано — пропускаем (удобно, если скрипт упадет и придется перезапускать)
    if (fs.existsSync(filePath)) {
      console.log(`[${i + 1}/${players.length}] Фото ${playerId} уже есть, пропускаем.`);
      continue;
    }

    try {
      console.log(`[${i + 1}/${players.length}] Скачиваем фото для ID: ${playerId}...`);
      
      // Запрашиваем картинку напрямую с публичного CDN
      const response = await fetch(`https://img.sofascore.com/api/v1/player/${playerId}/image`);

      if (!response.ok) {
         console.log(`[${i + 1}/${players.length}] У игрока ${playerId} нет фото на сервере (статус ${response.status}).`);
         await new Promise(resolve => setTimeout(resolve, 500));
         continue; 
      }

      const buffer = await response.arrayBuffer();
      
      // Сохраняем в файл
      fs.writeFileSync(filePath, Buffer.from(buffer));
      console.log(`[${i + 1}/${players.length}] Успешно скачано: ${playerId}.png`);
      
      // Делаем паузу в 1 секунду между запросами
      await new Promise(resolve => setTimeout(resolve, 1000));

    } catch (err) {
      console.error(`Ошибка при скачивании ${playerId}:`, err);
    }
  }

  console.log('Готово! Все доступные фото загружены.');
}

startSync();