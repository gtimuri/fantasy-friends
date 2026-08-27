import { config } from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { getRussianTeamName } from '../src/lib/team-names';

config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL as string,
  process.env.SUPABASE_SERVICE_ROLE_KEY as string
);

const headers = {
  'x-rapidapi-key': process.env.RAPIDAPI_KEY as string,
  'x-rapidapi-host': 'sportapi7.p.rapidapi.com',
};

async function importTeams() {
  const TOURNAMENT_ID = 17;
  const CORRECT_SEASON_ID = 96668; // Премьер-лига 26/27
  
  console.log(`🔍 Загружаем команды АПЛ для сезона 25/26 (ID: ${CORRECT_SEASON_ID})...`);
  
  const url = `https://sportapi7.p.rapidapi.com/api/v1/unique-tournament/${TOURNAMENT_ID}/season/${CORRECT_SEASON_ID}/teams`;

  try {
    const res = await fetch(url, { method: 'GET', headers });
    
    if (!res.ok) {
      console.error(`❌ Ошибка HTTP: ${res.status}`);
      return;
    }

    const data = await res.json();
    const teams = data.teams;

    if (!teams || !Array.isArray(teams)) {
      console.log('❌ Массив команд не найден в ответе:', data);
      return;
    }

    console.log(`✅ Получено команд от API: ${teams.length}`);

const teamsToInsert = teams.map((team: any) => ({
  id: team.id,
  name: getRussianTeamName(team.id, team.name),
  short_name: getRussianTeamName(team.id, team.shortName || team.name),
  slug: team.slug,
  colors: team.teamColors || team.colors || null,
  logo_url: `https://img.sofascore.com/api/v1/team/${team.id}/image`,
}));

    const { error } = await supabase
      .from('teams')
      .upsert(teamsToInsert, { onConflict: 'id' });

    if (error) {
      console.error('❌ Ошибка при записи в Supabase:', error.message);
    } else {
      console.log('🎉 Команды успешно сохранены в базу данных!');
    }

  } catch (err) {
    console.error('❌ Ошибка выполнения:', err);
  }
}

importTeams();