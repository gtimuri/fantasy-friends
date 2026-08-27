const RUSSIAN_TEAM_NAMES: Record<number, string> = {
  7: 'Кристал Пэлас',
  11: 'Ковентри Сити',
  14: 'Ноттингем Форест',
  17: 'Манчестер Сити',
  30: 'Брайтон',
  32: 'Ипсвич Таун',
  33: 'Тоттенхэм Хотспур',
  34: 'Лидс Юнайтед',
  35: 'Манчестер Юнайтед',
  38: 'Челси',
  39: 'Ньюкасл Юнайтед',
  40: 'Астон Вилла',
  41: 'Сандерленд',
  42: 'Арсенал',
  43: 'Фулхэм',
  44: 'Ливерпуль',
  48: 'Эвертон',
  50: 'Брентфорд',
  60: 'Борнмут',
  96: 'Халл Сити',
};

export const getRussianTeamName = (teamId: number, fallbackName: string): string =>
  RUSSIAN_TEAM_NAMES[teamId] || fallbackName;

export const getRussianTeamShortName = (teamId: number, fallbackName: string): string =>
  RUSSIAN_TEAM_NAMES[teamId] || fallbackName;

export const getTeamLogoUrl = (teamId: number): string =>
  `https://img.sofascore.com/api/v1/team/${teamId}/image`;
