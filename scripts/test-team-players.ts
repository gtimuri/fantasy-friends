import { config } from 'dotenv';
config({ path: '.env.local' });

const headers = {
  'x-rapidapi-key': process.env.RAPIDAPI_KEY as string,
  'x-rapidapi-host': 'sportapi7.p.rapidapi.com',
};

async function testTeamPlayers() {
  const teamId = 42; // ID Арсенала
  const url = `https://sportapi7.p.rapidapi.com/api/v1/team/${teamId}/players`;

  console.log(`🔍 Запрашиваем игроков для команды ID ${teamId}...`);
  
  try {
    const res = await fetch(url, { headers });
    if (!res.ok) {
      console.error(`❌ Ошибка HTTP: ${res.status} ${res.statusText}`);
      const text = await res.text();
      console.error(text);
      return;
    }

    const data = await res.json();
    console.log('✅ Успешно получено!');
    
    // Проверим структуру ответа
    const players = data.players || data;
    console.log(`Найдено игроков в команде: ${Array.isArray(players) ? players.length : 'структура отличается'}`);
    
    if (Array.isArray(players) && players.length > 0) {
      console.log('Пример игрока:', JSON.stringify(players[0], null, 2));
    } else {
      console.log('Ответ:', data);
    }
  } catch (err) {
    console.error('❌ Ошибка:', err);
  }
}

testTeamPlayers();