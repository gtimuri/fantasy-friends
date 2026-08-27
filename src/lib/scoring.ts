// Определяем позиции согласно документу и экспортируем тип
export type Position = 'GK' | 'DEF' | 'MID' | 'FWD';

const POSITION_MAP: Record<string, Position> = {
  G: 'GK',
  GK: 'GK',
  D: 'DEF',
  DEF: 'DEF',
  M: 'MID',
  MID: 'MID',
  F: 'FWD',
  FWD: 'FWD',
};

// Сырая статистика, которая будет приходить из SportAPI7
interface RawPlayerStats {
  minutesPlayed: number;
  goals: number;
  assists: number;
  goalsConcededWhilePlaying: number; // Важно для сухаря и штрафов вратаря
  saves: number;
  penaltiesSaved: number;
  yellowCards: number;
  redCards: number; // 0, 1 (прямая) или 2 (две желтые)
  ownGoals: number;
  missedPenalties: number;
  errorLeadToAGoal: number;
  wonTackle: number;
  interceptionWon: number;
  totalClearance: number;
  outfielderBlock: number;
  keyPass: number;
  bigChanceCreated: number;
}

export class ScoringEngine {
  
  /**
   * 1. Подсчет индивидуальных очков игрока
   */
  static calculatePlayerPoints(position: Position, stats: Partial<RawPlayerStats>): number {
    const normalizedPosition = POSITION_MAP[position] || position;
    // Если параметра нет в JSON, он считается равным 0 
    const s: RawPlayerStats = {
      minutesPlayed: 0, goals: 0, assists: 0, goalsConcededWhilePlaying: 0,
      saves: 0, penaltiesSaved: 0, yellowCards: 0, redCards: 0, ownGoals: 0,
      missedPenalties: 0, errorLeadToAGoal: 0, wonTackle: 0, interceptionWon: 0,
      totalClearance: 0, outfielderBlock: 0, keyPass: 0, bigChanceCreated: 0,
      ...stats
    };

    let totalPoints = 0;

    // 1. Базовые очки за участие
    if (s.minutesPlayed >= 60) totalPoints += 2;
    else if (s.minutesPlayed > 0) totalPoints += 1;

    // Если не вышел на поле, сразу возвращаем 0 
    if (s.minutesPlayed === 0) return 0;

    // 2. Голы и голевые передачи
    const goalPoints = { GK: 10, DEF: 6, MID: 5, FWD: 4 };
    totalPoints += s.goals * goalPoints[normalizedPosition];
    totalPoints += s.assists * 3;

    // 3. Сухой матч (только если сыграл >= 60 минут и пропустил 0)
    if (s.minutesPlayed >= 60 && s.goalsConcededWhilePlaying === 0) {
      const cleanSheetPoints = { GK: 4, DEF: 4, MID: 1, FWD: 0 };
      totalPoints += cleanSheetPoints[normalizedPosition];
    }

    // 4. Очки вратарей
    if (normalizedPosition === 'GK') {
      totalPoints += Math.floor(s.saves / 3); // +1 за каждые 3 сейва 
      totalPoints += s.penaltiesSaved * 5; // +5 за отбитый пенальти 
      totalPoints -= Math.floor(s.goalsConcededWhilePlaying / 2); // -1 за каждые 2 пропущенных 
    }

    // 5. Дисциплинарные и специальные штрафы
    if (s.redCards > 0) {
      totalPoints -= 3; // Удаление (прямое или 2 желтые) = -3 
    } else {
      totalPoints -= s.yellowCards * 1; // Желтая только если не было красной
    }
    totalPoints -= s.ownGoals * 2;
    totalPoints -= s.missedPenalties * 2;
    totalPoints -= s.errorLeadToAGoal * 2;

    // 6. Оборонительные действия (DEF)
    let defBonus = 0;
    if (normalizedPosition !== 'GK') {
      const defScore = s.wonTackle + s.interceptionWon + s.totalClearance + s.outfielderBlock; 
      
      if (normalizedPosition === 'DEF') {
        if (defScore >= 14) defBonus = 3;
        else if (defScore >= 10) defBonus = 2;
        else if (defScore >= 6) defBonus = 1;
      } else { // MID, FWD
        if (defScore >= 10) defBonus = 3;
        else if (defScore >= 7) defBonus = 2;
        else if (defScore >= 4) defBonus = 1;
      }
    }

    // 7. Созидательные действия (CRE)
    let creBonus = 0;
    if (normalizedPosition !== 'GK') {
      const creScore = s.keyPass + (2 * s.bigChanceCreated); 
      
      if (creScore >= 7) creBonus = 3;
      else if (creScore >= 5) creBonus = 2;
      else if (creScore >= 3) creBonus = 1;
    }

    // 8. Общий специальный бонус (максимум +3)
    const specialBonus = Math.min(defBonus + creBonus, 3); 
    totalPoints += specialBonus;

    return totalPoints;
  }

  /**
   * 2. Подсчет очков команды пользователя
   */
  static calculateUserTeamScore(
    starters: { id: number, points: number }[],
    bench: { id: number, points: number }[],
    captainId: number,
    viceCaptainId: number
  ): number {
    let teamTotal = 0;

    // Проверяем, играл ли капитан
    const captain = starters.find(p => p.id === captainId) || bench.find(p => p.id === captainId);
    const isCaptainPlayed = captain && captain.points !== 0; 
    
    const activeCaptainId = isCaptainPlayed ? captainId : viceCaptainId;

    // Считаем основу (100% очков)
    starters.forEach(player => {
      let pts = player.points;
      if (player.id === activeCaptainId) {
        pts *= 2; // Умножение очков капитана
      }
      teamTotal += pts;
    });

    // Считаем скамейку (50% очков, сохраняем дроби и минусы)
    bench.forEach(player => {
      const pts = player.points * 0.5; 
      teamTotal += pts;
    });

    return teamTotal;
  }
}