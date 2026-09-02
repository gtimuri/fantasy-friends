// Player positions used by the Fantasy & Friends scoring rules.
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

interface RawPlayerStats {
  minutesPlayed: number;
  goals: number;
  assists: number;
  goalsConcededWhilePlaying: number;
  saves: number;
  penaltiesSaved: number;
  yellowCards: number;
  redCards: number;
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

export interface ScoredPlayer {
  id: number;
  points: number;
  minutesPlayed: number;
}

export interface ScoreBreakdownItem {
  label: string;
  value: number;
}

export class ScoringEngine {
  static buildBreakdown(position: string, stats: Partial<RawPlayerStats>): ScoreBreakdownItem[] {
    const normalizedPosition = POSITION_MAP[position] || position;
    const s: RawPlayerStats = {
      minutesPlayed: 0,
      goals: 0,
      assists: 0,
      goalsConcededWhilePlaying: 0,
      saves: 0,
      penaltiesSaved: 0,
      yellowCards: 0,
      redCards: 0,
      ownGoals: 0,
      missedPenalties: 0,
      errorLeadToAGoal: 0,
      wonTackle: 0,
      interceptionWon: 0,
      totalClearance: 0,
      outfielderBlock: 0,
      keyPass: 0,
      bigChanceCreated: 0,
      ...stats,
    };

    const breakdown: ScoreBreakdownItem[] = [];

    if (s.minutesPlayed > 0) {
      breakdown.push({
        label: 'Игровое время',
        value: s.minutesPlayed >= 60 ? 2 : 1,
      });
    }

    const goalPoints = { GK: 10, DEF: 6, MID: 5, FWD: 4 } as const;
    if (s.goals > 0) {
      breakdown.push({ label: `Голы (${s.goals})`, value: s.goals * goalPoints[normalizedPosition as keyof typeof goalPoints] });
    }
    if (s.assists > 0) {
      breakdown.push({ label: `Пасы (${s.assists})`, value: s.assists * 3 });
    }

    if (s.minutesPlayed >= 60 && s.goalsConcededWhilePlaying === 0) {
      const cleanSheetPoints = { GK: 4, DEF: 4, MID: 1, FWD: 0 } as const;
      const cleanSheetValue = cleanSheetPoints[normalizedPosition as keyof typeof cleanSheetPoints] ?? 0;
      if (cleanSheetValue > 0) {
        breakdown.push({ label: 'Сухой матч', value: cleanSheetValue });
      }
    }

    if (normalizedPosition === 'GK') {
      if (s.saves > 0) {
        breakdown.push({ label: `Сэйвы (${s.saves})`, value: Math.floor(s.saves / 3) });
      }
      if (s.penaltiesSaved > 0) {
        breakdown.push({ label: `Пенальти вратаря (${s.penaltiesSaved})`, value: s.penaltiesSaved * 5 });
      }
      if (s.goalsConcededWhilePlaying > 0) {
        breakdown.push({ label: `Пропущенные (${s.goalsConcededWhilePlaying})`, value: -Math.floor(s.goalsConcededWhilePlaying / 2) });
      }
    }

    if (s.redCards > 0) {
      breakdown.push({ label: 'Красная карточка', value: -3 });
    } else if (s.yellowCards > 0) {
      breakdown.push({ label: `Жёлтая карточка (${s.yellowCards})`, value: -s.yellowCards });
    }

    if (s.ownGoals > 0) {
      breakdown.push({ label: `Автогол (${s.ownGoals})`, value: -s.ownGoals * 2 });
    }
    if (s.missedPenalties > 0) {
      breakdown.push({ label: `Промах с пенальти (${s.missedPenalties})`, value: -s.missedPenalties * 2 });
    }
    if (s.errorLeadToAGoal > 0) {
      breakdown.push({ label: `Ошибка, приведшая к голу (${s.errorLeadToAGoal})`, value: -s.errorLeadToAGoal * 2 });
    }

    let defBonus = 0;
    if (normalizedPosition !== 'GK') {
      const defScore = s.wonTackle + s.interceptionWon + s.totalClearance + s.outfielderBlock;

      if (normalizedPosition === 'DEF') {
        if (defScore >= 14) defBonus = 3;
        else if (defScore >= 10) defBonus = 2;
        else if (defScore >= 6) defBonus = 1;
      } else {
        if (defScore >= 10) defBonus = 3;
        else if (defScore >= 7) defBonus = 2;
        else if (defScore >= 4) defBonus = 1;
      }
    }

    let creBonus = 0;
    if (normalizedPosition !== 'GK') {
      const creScore = s.keyPass + 2 * s.bigChanceCreated;
      if (creScore >= 7) creBonus = 3;
      else if (creScore >= 5) creBonus = 2;
      else if (creScore >= 3) creBonus = 1;
    }

    const bonusValue = defBonus + creBonus;
    if (bonusValue > 0) {
      breakdown.push({ label: 'Защита / создание', value: bonusValue });
    }

    return breakdown.filter(item => item.value !== 0);
  }

  static calculatePlayerPoints(position: Position, stats: Partial<RawPlayerStats>): number {
    const normalizedPosition = POSITION_MAP[position] || position;
    const s: RawPlayerStats = {
      minutesPlayed: 0,
      goals: 0,
      assists: 0,
      goalsConcededWhilePlaying: 0,
      saves: 0,
      penaltiesSaved: 0,
      yellowCards: 0,
      redCards: 0,
      ownGoals: 0,
      missedPenalties: 0,
      errorLeadToAGoal: 0,
      wonTackle: 0,
      interceptionWon: 0,
      totalClearance: 0,
      outfielderBlock: 0,
      keyPass: 0,
      bigChanceCreated: 0,
      ...stats,
    };

    if (s.minutesPlayed === 0) return 0;

    let totalPoints = s.minutesPlayed >= 60 ? 2 : 1;

    const goalPoints = { GK: 10, DEF: 6, MID: 5, FWD: 4 };
    totalPoints += s.goals * goalPoints[normalizedPosition];
    totalPoints += s.assists * 3;

    if (s.minutesPlayed >= 60 && s.goalsConcededWhilePlaying === 0) {
      const cleanSheetPoints = { GK: 4, DEF: 4, MID: 1, FWD: 0 };
      totalPoints += cleanSheetPoints[normalizedPosition];
    }

    if (normalizedPosition === 'GK') {
      totalPoints += Math.floor(s.saves / 3);
      totalPoints += s.penaltiesSaved * 5;
      totalPoints -= Math.floor(s.goalsConcededWhilePlaying / 2);
    }

    if (s.redCards > 0) {
      totalPoints -= 3;
    } else {
      totalPoints -= s.yellowCards;
    }
    totalPoints -= s.ownGoals * 2;
    totalPoints -= s.missedPenalties * 2;
    totalPoints -= s.errorLeadToAGoal * 2;

    let defBonus = 0;
    if (normalizedPosition !== 'GK') {
      const defScore =
        s.wonTackle +
        s.interceptionWon +
        s.totalClearance +
        s.outfielderBlock;

      if (normalizedPosition === 'DEF') {
        if (defScore >= 14) defBonus = 3;
        else if (defScore >= 10) defBonus = 2;
        else if (defScore >= 6) defBonus = 1;
      } else {
        if (defScore >= 10) defBonus = 3;
        else if (defScore >= 7) defBonus = 2;
        else if (defScore >= 4) defBonus = 1;
      }
    }

    let creBonus = 0;
    if (normalizedPosition !== 'GK') {
      const creScore = s.keyPass + 2 * s.bigChanceCreated;
      if (creScore >= 7) creBonus = 3;
      else if (creScore >= 5) creBonus = 2;
      else if (creScore >= 3) creBonus = 1;
    }

    totalPoints += Math.min(defBonus + creBonus, 3);
    return totalPoints;
  }

  static calculateUserTeamScore(
    starters: ScoredPlayer[],
    bench: ScoredPlayer[],
    captainId: number,
    viceCaptainId: number,
  ): number {
    const captain =
      starters.find((player) => player.id === captainId) ||
      bench.find((player) => player.id === captainId);
    const captainPlayed = (captain?.minutesPlayed || 0) > 0;
    const activeCaptainId = captainPlayed ? captainId : viceCaptainId;

    let teamTotal = starters.reduce((sum, player) => {
      const multiplier = player.id === activeCaptainId ? 2 : 1;
      return sum + player.points * multiplier;
    }, 0);

    teamTotal += bench.reduce((sum, player) => sum + player.points * 0.5, 0);
    return Math.round(teamTotal * 10) / 10;
  }
}
