// Ответ функции public.ucl_wrapped() (см. supabase/migrations/20261212_ucl_wrapped.sql)

export interface WPlayer {
  id: number;
  name: string;
  photo: string | null;
  team: string | null;
}

export interface WTour {
  gw: number;
  n: number;
}

export interface WTourPoint {
  n: number;
  gw: number;
  pts: number;
  cum: number;
  rank: number;
}

export interface WUser {
  user_id: string;
  nickname: string | null;
  avatar_url: string | null;
  total: number;
  best: number;
  worst: number;
  stddev: number;
  pred_pts: number;
  cap_bonus: number;
  bench_raw: number;
  bench_counted: number;
  pred_answered: number;
  pred_correct: number;
  event_picked: number;
  event_success: number;
  per_tour: WTourPoint[];
}

export interface WCaptain {
  n: number;
  gw: number;
  raw: number;
  player: WPlayer | null;
  best: { raw: number; player: WPlayer | null } | null;
}

export interface WPlayerStat {
  total: number;
  starts: number;
  player: WPlayer | null;
}

export interface WrappedData {
  me: { user_id: string; nickname: string | null; avatar_url: string | null } | null;
  tours: WTour[];
  total_tours: number;
  users: WUser[];
  my: {
    captains: WCaptain[];
    favorite: WPlayerStat | null;
    traitor: WPlayerStat | null;
    best_bench: { gw: number; n: number; raw: number; player: WPlayer | null } | null;
    unique_picks: {
      count: number;
      best: { n: number; counted: number; player: WPlayer | null } | null;
    } | null;
  };
}
