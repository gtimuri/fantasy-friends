import { config } from 'dotenv';
import { createClient } from '@supabase/supabase-js';
// Путь до твоего калькулятора 
import { ScoringEngine, Position } from '../src/lib/scoring';

config({ path: '.env.local' });

// Инициализируем Supabase. Используем SERVICE_ROLE_KEY, чтобы писать в БД без проблем с правами доступа.
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL as string,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string
);

// Настройки для запросов к SportAPI7
const API_OPTIONS = {
  method: 'GET',
  headers: {
    'x-rapidapi-key': process.env.RAPIDAPI_KEY as string,
    'x-rapidapi-host': 'sportapi7.p.rapidapi.com'
  }
};

/**
 * Основная функция синхронизации матча.
 * @param eventId ID матча в SportAPI7 (например '11352376')
 * @param gameweekId Наш внутренний ID тура в Supabase (например 1)
 */
async function syncMatchStats(eventId: string, gameweekId: number) {
  try {
    console.log(`Начинаем загрузку статистики матча ${eventId}...`);
    
    // 1. Получаем составы и основную статистику (минуты, отборы, пасы)
    const lineupsRes = await fetch(`https://sportapi7.p.rapidapi.com/api/v1/event/${eventId}/lineups`, API_OPTIONS);
    const lineupsData = await lineupsRes.json();

    // 2. Получаем инциденты (голы, карточки, ассисты)
    const incidentsRes = await fetch(`https://sportapi7.p.rapidapi.com/api/v1/event/${eventId}/incidents`, API_OPTIONS);
    const incidentsData = await incidentsRes.json();

    // Собираем игроков обеих команд в один массив
    const allPlayers = [...(lineupsData.home?.players || []), ...(lineupsData.away?.players || [])];

    if (allPlayers.length === 0) {
      console.log('Данные об игроках не найдены (возможно матч еще не начался).');
      return;
    }

    const statsToInsert = [];

    // Проходимся по каждому игроку, который есть в заявке на матч
    for (const p of allPlayers) {
      const playerId = p.player.id;

      // 3. Достаем позицию игрока ИЗ НАШЕЙ БАЗЫ, а не из API 
      // (как строго указано в ТЗ: "Фэнтези-позиция фиксируется... Матчевая позиция не влияет")
      const { data: dbPlayer } = await supabase
        .from('players')
        .select('id, position')
        .eq('id', playerId)
        .single();

      if (!dbPlayer) {
        // Если игрока нет в нашей базе, мы не можем посчитать ему очки (не знаем его фэнтези-позицию и цену). Пропускаем.
        continue; 
      }

      // 4. Фильтруем инциденты для конкретного игрока
      const incidents = incidentsData.incidents || [];
      const playerIncidents = incidents.filter((inc: any) => inc.player?.id === playerId);
      
      const goals = playerIncidents.filter((inc: any) => inc.incidentType === 'goal' && inc.isOwnGoal !== true).length;
      const ownGoals = playerIncidents.filter((inc: any) => inc.incidentType === 'goal' && inc.isOwnGoal === true).length;
      
      // Ассисты лежат в отдельном поле
      const assists = incidents.filter((inc: any) => inc.assist1?.id === playerId).length;
      
      const yellowCards = playerIncidents.filter((inc: any) => inc.incidentType === 'card' && inc.incidentClass === 'yellow').length;
      const redCards = playerIncidents.filter((inc: any) => inc.incidentType === 'card' && inc.incidentClass === 'red').length;

      // 5. Собираем сырую стату для калькулятора
      const rawStats = {
        minutesPlayed: p.statistics?.minutesPlayed || 0,
        goals: goals,
        assists: assists,
        goalsConcededWhilePlaying: p.statistics?.goalsConceded || 0,
        saves: p.statistics?.saves || 0,
        penaltiesSaved: p.statistics?.penaltiesSaved || 0,
        yellowCards: yellowCards,
        redCards: redCards,
        ownGoals: ownGoals,
        missedPenalties: p.statistics?.missedPenalties || 0,
        errorLeadToAGoal: p.statistics?.errorLeadToAGoal || 0,
        wonTackle: p.statistics?.wonTackle || 0,
        interceptionWon: p.statistics?.interceptionWon || 0,
        totalClearance: p.statistics?.totalClearance || 0,
        outfielderBlock: p.statistics?.outfielderBlock || 0,
        keyPass: p.statistics?.keyPass || 0,
        bigChanceCreated: p.statistics?.bigChanceCreated || 0,
      };

      // 6. СЧИТАЕМ ОЧКИ НАШИМ КАЛЬКУЛЯТОРОМ
      const calculatedPoints = ScoringEngine.calculatePlayerPoints(dbPlayer.position as Position, rawStats);

      // 7. Готовим объект для вставки в БД
      statsToInsert.push({
        player_id: dbPlayer.id,
        gameweek_id: gameweekId,
        fixture_id: eventId,
        
        minutes_played: rawStats.minutesPlayed,
        goals: rawStats.goals,
        assists: rawStats.assists,
        goals_conceded: rawStats.goalsConcededWhilePlaying,
        saves: rawStats.saves,
        yellow_cards: rawStats.yellowCards,
        red_cards: rawStats.redCards,
        won_tackle: rawStats.wonTackle,
        key_pass: rawStats.keyPass,
        
        points_earned: calculatedPoints // <-- Самое главное! Записываем посчитанные баллы
      });
    }

    // 8. Массово сохраняем в Supabase
    if (statsToInsert.length > 0) {
      const { error } = await supabase
        .from('player_match_stats')
        .upsert(statsToInsert, { onConflict: 'player_id,fixture_id' }); // upsert обновит данные, если скрипт запустить дважды

      if (error) {
        console.error('Ошибка записи в Supabase:', error);
      } else {
        console.log(`✅ Успешно сохранена статистика для ${statsToInsert.length} игроков в матче ${eventId}!`);
      }
    }

  } catch (error) {
    console.error('Критическая ошибка при синхронизации матча:', error);
  }
}

// Запускаем скрипт (здесь нужно подставить реальный ID матча из SportAPI7 и ID тура)
// syncMatchStats('11352376', 1);