import { config } from 'dotenv';
import { readFile } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';

config({ path: '.env.local' });

const filePath = process.argv[2];
const league = process.argv[3] || 'epl';

if (!filePath || !['epl', 'ucl'].includes(league)) {
  console.error('Использование: npx tsx update-prices.ts <файл.csv> epl|ucl');
  process.exit(1);
}

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL as string,
  process.env.SUPABASE_SERVICE_ROLE_KEY as string,
);

async function main() {
  const csv = await readFile(filePath, 'utf8');
  const rows = csv.split(/\r?\n/).map(row => row.trim()).filter(Boolean);
  const delimiter = (rows[0] || '').includes(';') ? ';' : ',';
  const header = rows.shift()?.toLowerCase().split(delimiter).map(value => value.trim()) || [];
  const playerIdIndex = header.includes('player_id') ? header.indexOf('player_id') : header.indexOf('id');
  const priceIndex = header.indexOf('price');

  if (playerIdIndex < 0 || priceIndex < 0) {
    throw new Error('CSV должен содержать колонки id/player_id и price');
  }

  const updates = rows.map(row => row.split(delimiter)).map(values => ({
    player_id: Number(values[playerIdIndex]),
    league,
    price: Number(values[priceIndex]),
    price_locked: true,
    updated_at: new Date().toISOString(),
  })).filter(row => Number.isInteger(row.player_id) && Number.isFinite(row.price));

  if (updates.length === 0) throw new Error('В CSV нет корректных строк');

  const playerIds = updates.map(row => row.player_id);
  const { data: existingPlayers, error: playersError } = await supabase
    .from('players')
    .select('id')
    .in('id', playerIds);
  if (playersError) throw playersError;

  const existingIds = new Set((existingPlayers || []).map(player => Number(player.id)));
  const missingIds = playerIds.filter(playerId => !existingIds.has(playerId));
  const validUpdates = updates.filter(row => existingIds.has(row.player_id));
  if (missingIds.length > 0) {
    console.warn(`Пропущены игроки, которых нет в players: ${missingIds.join(', ')}`);
  }
  if (validUpdates.length === 0) throw new Error('В CSV нет игроков, присутствующих в таблице players');

  const { error } = await supabase
    .from('player_league_data')
    .upsert(validUpdates, { onConflict: 'player_id,league' });

  if (error) throw error;
  console.log(`Обновлено цен: ${validUpdates.length}, пропущено: ${missingIds.length}, лига: ${league}`);
}

main().catch(error => {
  console.error('Ошибка загрузки цен:', error);
  process.exitCode = 1;
});
