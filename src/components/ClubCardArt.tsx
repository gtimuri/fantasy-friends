'use client';

import { useState, type CSSProperties } from 'react';
import { getTeamLogoUrl } from '@/lib/team-names';

type Kit = 'solid' | 'stripes' | 'hoops' | 'split';
type ClubTheme = [primary: string, secondary: string, kit: Kit];
// Visual tones inspired by the clubs' traditional colours, not official brand specifications.
const CLUB_THEMES: Record<number, ClubTheme> = {
  7:['#164693','#d8263b','stripes'],11:['#77bcec','#fff','solid'],14:['#dc122e','#fff','solid'],
  17:['#6cabdd','#eff8ff','solid'],30:['#0759b5','#fff','stripes'],32:['#1357b3','#fff','solid'],
  33:['#f3f5fa','#132257','solid'],34:['#f5f6fa','#f4c523','solid'],35:['#da291c','#17191d','solid'],
  38:['#0753bb','#fff','solid'],39:['#15171c','#f4f5fa','stripes'],40:['#771d42','#99c8ed','split'],
  41:['#dc1935','#fff','stripes'],42:['#ef142c','#fff','split'],43:['#f1f3f4','#18191d','solid'],
  44:['#c8102e','#e6fff4','solid'],48:['#0641ad','#fff','solid'],50:['#e32232','#fff','stripes'],
  60:['#c82132','#16171b','stripes'],96:['#eb9b25','#17191b','stripes'],
  3250:['#f9d237','#18191c','split'],2702:['#a12e40','#f4ad31','solid'],2836:['#dc2035','#fff','stripes'],
  2672:['#dc052d','#fff','solid'],656:['#f6db28','#22242a','solid'],2673:['#f9d900','#15171b','solid'],
  2888:['#1163bc','#15171a','stripes'],2704:['#146ac4','#fff','solid'],2817:['#a50044','#004d98','stripes'],
  3002:['#0759b3','#fff','stripes'],3313:['#ed6f1a','#1c2026','solid'],3052:['#f3d037','#172a5e','stripes'],
  2959:['#e02035','#fff','split'],3061:['#a90432','#f7aa21','split'],2697:['#1176c1','#15191e','stripes'],
  2058:['#f2f3f4','#181a1f','stripes'],1643:['#d62843','#142a52','solid'],1644:['#004170','#e33745','split'],
  2952:['#e32838','#fff','stripes'],36360:['#f5f5fa','#e52b42','solid'],1648:['#da2b37','#f9d83e','split'],
  2816:['#009653','#fff','stripes'],2829:['#f1f3f8','#d8b455','solid'],267828:['#163967','#d13049','split'],
  2404:['#72bbef','#fff','solid'],2216:['#da243e','#fff','split'],3001:['#008e51','#fff','hoops'],
  2714:['#129adf','#fff','solid'],2677:['#f3f3f5','#e62b36','hoops'],1164:['#193b6c','#f0f4fa','solid'],
  2819:['#f0d13e','#182e61','solid'],
};
const WEBP_CRESTS = new Set([60,2714,2702,3052,3250,39,11,38,1644,3061,3001,3002,96,2888]);

export const getCardCrestUrl = (teamId: number) =>
  CLUB_THEMES[teamId] ? `/club-crests/${teamId}.${WEBP_CRESTS.has(teamId) ? 'webp' : 'png'}` : getTeamLogoUrl(teamId);

export const clubCardStyle = (teamId?: number): CSSProperties | undefined => {
  const theme = teamId == null ? undefined : CLUB_THEMES[teamId];
  return theme ? { '--club-primary': theme[0], '--club-secondary': theme[1] } as CSSProperties : undefined;
};

export function ClubCardArt({ teamId, team }: { teamId?: number; team: string }) {
  const [failed, setFailed] = useState(false);
  const theme = teamId == null ? undefined : CLUB_THEMES[teamId];
  const crest = teamId != null && !failed ? getCardCrestUrl(teamId) : null;
  return <>
    <div className="club-card-art" data-kit={theme?.[2] ?? 'solid'} aria-hidden="true">
      <div className="club-kit-texture" />
      {crest && <img src={crest} alt="" className="club-card-watermark" onError={() => setFailed(true)} />}
    </div>
    <div className="club-card-lockup">
      {crest ? <img src={crest} alt="" onError={() => setFailed(true)} /> : <span className="club-card-fallback">{team.slice(0,2).toUpperCase()}</span>}
      <span>{team}</span>
    </div>
  </>;
}
