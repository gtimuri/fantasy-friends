import { config } from 'dotenv';
config({ path: '.env.local' });

const headers = {
  'x-rapidapi-key': process.env.RAPIDAPI_KEY as string,
  'x-rapidapi-host': 'sportapi7.p.rapidapi.com',
};

async function inspectRound() {
  const seasonId = '96668'; // ID сезона 26/27
  const url = `https://sportapi7.p.rapidapi.com/api/v1/unique-tournament/17/season/${seasonId}/rounds`;

  try {
    const res = await fetch(url, { headers });
    if (!res.ok) {
      console.error(`❌ Ошибка HTTP: ${res.status}`);
      return;
    }

    const data = await res.json();
    if (data.rounds && data.rounds.length > 0) {
      console.log('📋 Полный объект первого раунда:');
      console.log(JSON.stringify(data.rounds[0], null, 2));
    } else {
      console.log('Пустой список раундов:', data);
    }
  } catch (err) {
    console.error('❌ Ошибка:', err);
  }
}

inspectRound();