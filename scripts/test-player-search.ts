import { config } from 'dotenv';
config({ path: '.env.local' });

const headers = {
  'x-rapidapi-key': process.env.RAPIDAPI_KEY as string,
  'x-rapidapi-host': 'sportapi7.p.rapidapi.com',
};

async function searchPlayer() {
  const query = 'Eberechi Eze';
  const url = `https://sportapi7.p.rapidapi.com/api/v1/search/all?q=${encodeURIComponent(query)}`;

  console.log(`🔍 Ищем игрока: "${query}"...`);
  
  try {
    const res = await fetch(url, { headers });
    if (!res.ok) {
      console.error(`❌ Ошибка HTTP: ${res.status} ${res.statusText}`);
      const text = await res.text();
      console.error(text);
      return;
    }

    const data = await res.json();
    const results = data.results || [];
    const players = results.filter((item: any) => item.type === 'player');

    console.log(`Найдено игроков: ${players.length}`);
    
    if (players.length > 0) {
      players.forEach((item: any, index: number) => {
        console.log(`\n[${index + 1}] Полные данные объекта:`, JSON.stringify(item, null, 2));
      });
    } else {
      console.log('Игроки не найдены.');
    }
  } catch (err) {
    console.error('❌ Ошибка:', err);
  }
}

searchPlayer();