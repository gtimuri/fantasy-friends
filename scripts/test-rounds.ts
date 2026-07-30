import { config } from 'dotenv';
config({ path: '.env.local' });

const headers = {
  'x-rapidapi-key': process.env.RAPIDAPI_KEY as string,
  'x-rapidapi-host': 'sportapi7.p.rapidapi.com',
};

async function testRounds() {
  const seasonId = '96668'; // ID сезона 26/27
  const url = `https://sportapi7.p.rapidapi.com/api/v1/unique-tournament/17/season/${seasonId}/rounds`;

  console.log(`🔍 Запрашиваем раунды для сезона 26/27 (ID: ${seasonId})...`);
  
  try {
    const res = await fetch(url, { headers });
    if (!res.ok) {
      console.error(`❌ Ошибка HTTP: ${res.status} ${res.statusText}`);
      const text = await res.text();
      console.error(text);
      return;
    }

    const data = await res.json();
    if (data.rounds) {
      console.log(`📋 Всего раундов: ${data.rounds.length}`);
      console.log('Пример первых раундов:', data.rounds.slice(0, 3));
    } else {
      console.log('Ответ от API:', data);
    }
  } catch (err) {
    console.error('❌ Ошибка:', err);
  }
}

testRounds();