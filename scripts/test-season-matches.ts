import { config } from 'dotenv';
config({ path: '.env.local' });

const headers = {
  'x-rapidapi-key': process.env.RAPIDAPI_KEY as string,
  'x-rapidapi-host': 'sportapi7.p.rapidapi.com',
};

async function testSeasonMatches() {
  const seasonId = '96668'; // ID сезона 26/27
  // Обычно матчи сезона пагинируются по страницам (начинаем с 0)
  const url = `https://sportapi7.p.rapidapi.com/api/v1/season/${seasonId}/matches/0`;

  console.log(`🔍 Запрашиваем матчи сезона ${seasonId} (страница 0)...`);
  
  try {
    const res = await fetch(url, { headers });
    if (!res.ok) {
      console.error(`❌ Ошибка HTTP: ${res.status} ${res.statusText}`);
      const text = await res.text();
      console.error(text);
      return;
    }

    const data = await res.json();
    const matches = data.events || data.matches || data;
    console.log(`✅ Успешно получено матчей на странице: ${Array.isArray(matches) ? matches.length : 'структура отличается'}`);
    console.log('Пример первого матча:', JSON.stringify(Array.isArray(matches) ? matches[0] : matches, null, 2));
  } catch (err) {
    console.error('❌ Ошибка:', err);
  }
}

testSeasonMatches();