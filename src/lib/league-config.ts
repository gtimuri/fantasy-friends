export type LeagueSlug = 'epl' | 'ucl';

export interface LeagueConfig {
  slug: LeagueSlug;
  seasonId: number;
  label: string;
  teamIds?: number[];
}

export const UCL_TEAM_IDS = [
  3250, 42, 2702, 40, 2836, 2672, 656, 2673, 2888, 2704, 2817, 3002,
  3313, 3052, 2959, 3061, 2697, 2058, 1643, 44, 17, 35, 1644, 2952,
  36360, 1648, 2816, 2829, 267828, 2404, 2218, 3001, 2714, 2677, 1164, 2819,
];

export const LEAGUE_CONFIG: Record<LeagueSlug, LeagueConfig> = {
  epl: {
    slug: 'epl',
    seasonId: 96668,
    label: 'Премьер-лига',
  },
  ucl: {
    slug: 'ucl',
    seasonId: 96518,
    label: 'Лига чемпионов',
    teamIds: UCL_TEAM_IDS,
  },
};

export function getLeagueConfig(value: string | string[] | undefined): LeagueConfig {
  const slug = Array.isArray(value) ? value[0] : value;
  return LEAGUE_CONFIG[slug === 'ucl' ? 'ucl' : 'epl'];
}
