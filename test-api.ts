import { config } from 'dotenv';
config({ path: '.env.local' });

const API_OPTIONS = {
  method: 'GET',
  headers: {
    'x-rapidapi-key': process.env.RAPIDAPI_KEY as string,
    'x-rapidapi-host': 'sportapi7.p.rapidapi.com'
  }
};

async function testMatch() {
  // Подставь сюда ID матча Арсенал - Ковентри из SportAPI7
  const eventId = '43451638'; 

  // 1. Смотрим составы
  const lineupsRes = await fetch(`https://sportapi7.p.rapidapi.com/api/v1/event/${eventId}/lineups`, API_OPTIONS);
  const lineups = await lineupsRes.json();
  console.log('--- СОСТАВЫ ---');
  console.dir(lineups, { depth: null });

  // 2. Смотрим события (голы, карточки)
  const incidentsRes = await fetch(`https://sportapi7.p.rapidapi.com/api/v1/event/${eventId}/incidents`, API_OPTIONS);
  const incidents = await incidentsRes.json();
  console.log('--- СОБЫТИЯ ---');
  console.dir(incidents, { depth: null });
}

testMatch();