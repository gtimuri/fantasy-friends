import { config } from 'dotenv';
config({ path: '.env.local' });

const headers = {
  'x-rapidapi-key': process.env.RAPIDAPI_KEY as string,
  'x-rapidapi-host': 'sportapi7.p.rapidapi.com',
};

async function fetchSeasons() {
  console.log('🔍 Запрашиваем список сезонов для АПЛ (tournament ID: 17)...');
  const url = 'https://sportapi7.p.rapidapi.com/api/v1/unique-tournament/17/seasons';

  try {
    const res = await fetch(url, { headers });
    if (!res.ok) {
      console.error(`❌ Ошибка HTTP: ${res.status}`);
      return;
    }

    const data = await res.json();
    const seasons = data.seasons || [];

    console.log(`\n📋 Найдено сезонов: ${seasons.length}\х`);
    seasons.slice(0, 5).forEach((s: any) => {
      console.log(`Год/Название: ${s.name} | ID сезона: ${s.id} | Year: ${s.year}`);
    });
  } catch (err) {
    console.error('❌ Ошибка при запросе сезонов:', err);
  }
}

fetchSeasons();