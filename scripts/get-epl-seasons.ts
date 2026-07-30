import { config } from 'dotenv';
config({ path: '.env.local' });

async function getEplSeasons() {
  // 17 - это uniqueTournamentId для АПЛ
  const url = 'https://sportapi7.p.rapidapi.com/api/v1/tournament/17/seasons';
  
  const options = {
    method: 'GET',
    headers: {
      'x-rapidapi-key': process.env.RAPIDAPI_KEY as string,
      'x-rapidapi-host': 'sportapi7.p.rapidapi.com'
    }
  };

  try {
    const response = await fetch(url, options);
    const data = await response.json();
    
    console.log('Доступные сезоны АПЛ:');
    // Выводим первые 5 сезонов, чтобы найти 26/27
    data.seasons.slice(0, 5).forEach((season: any) => {
      console.log(`Год: ${season.year}, ID сезона: ${season.id}`);
    });
  } catch (error) {
    console.error('Ошибка:', error);
  }
}

getEplSeasons();