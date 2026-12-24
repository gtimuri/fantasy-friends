// Данные секретного события для страницы «Итоги тура»

export interface ResultsEventPlayer {
  id: number;
  name: string;
  team: string | null;
  position: string | null;
}

export type DuelOutcome = 'win' | 'draw' | 'loss' | 'forfeit';

/** Одна дуэль: «вызывающий» против «соперника». Исход указан с точки зрения вызывающего. */
export interface ResultsDuel {
  challenger: { nickname: string; currentUser: boolean };
  opponent: { nickname: string; currentUser: boolean };
  challengerPlayer: ResultsEventPlayer | null;
  opponentPlayer: ResultsEventPlayer | null;
  challengerPoints: number;
  opponentPoints: number;
  outcome: DuelOutcome;
}

export interface ResultsEventPick {
  id: number;
  name: string;
  team: string | null;
  points: number | null;
  success?: boolean;
}

export interface ResultsEventEntry {
  nickname: string;
  currentUser: boolean;
  picks: ResultsEventPick[];
  bonus: number;
}

export interface ResultsEvent {
  mechanic: string;
  title: string;
  description: string;
  reward: number;
  /** Выборы раскрыты (дедлайн события прошёл) */
  revealed: boolean;
  /** Тур завершён: результаты окончательные */
  final: boolean;
  duels?: ResultsDuel[];
  entries?: ResultsEventEntry[];
}
