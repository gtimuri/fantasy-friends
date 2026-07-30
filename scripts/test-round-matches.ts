import { config } from 'dotenv';
config({ path: '.env.local' });

const headers = {
  'x-rapidapi-key': process.env.RAPIDAPI_KEY as string,
  'x-rapidapi-host': 'sportapi7.p.rapidapi.com',
};

async function testRoundMatches() {
  const seasonId = '96668'; // ID сезона 26/27
  const roundNumber = 1;
  const url = `https://sportapi7.p.rapidapi.com/api/v1/season/${seasonId}/round/${roundNumber}/matches`;

  console.log(`🔍 Запрашиваем матчи для раунда ${roundNumber} (сезон ${seasonId})...`);
  
  try {
    const res = await fetch(url, { headers });
    if (!res.ok) {
      console.error(`❌ Ошибка HTTP: ${res.status} ${res.statusText}`);
      const text = await res.text();
      console.error(text);
      return;
    }

    const data = await res.json();
    console.log('✅ Успешно получено. Структура матчей раунда:');
    console.log(JSON.stringify(data, null, 2).slice(0, 1000));
  } catch (err) {
    console.error('❌ Ошибка:', err);
  }
}

testRoundMatches();