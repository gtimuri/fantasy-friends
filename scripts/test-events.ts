import { config } from 'dotenv';
config({ path: '.env.local' });

const headers = {
  'x-rapidapi-key': process.env.RAPIDAPI_KEY as string,
  'x-rapidapi-host': 'sportapi7.p.rapidapi.com',
};

async function testEvents() {
  const seasonId = '96668'; // ID сезона 26/27
  const roundNumber = 1;
  const url = `https://sportapi7.p.rapidapi.com/api/v1/unique-tournament/17/season/${seasonId}/events/round/${roundNumber}`;

  console.log(`🔍 Запрашиваем события для раунда ${roundNumber} (сезон ${seasonId})...`);
  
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
    const events = data.events || data;
    console.log(`Найдено матчей в раунде: ${Array.isArray(events) ? events.length : 'структура отличается'}`);
    if (Array.isArray(events) && events.length > 0) {
      console.log('Пример матча:', JSON.stringify(events[0], null, 2));
    } else {
      console.log('Ответ:', data);
    }
  } catch (err) {
    console.error('❌ Ошибка:', err);
  }
}

testEvents();