'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { currentGameweek, previousSquad, transferCount } from '@/lib/current-gameweek';
import { LEAGUE_CONFIG, type LeagueConfig } from '@/lib/league-config';
import WrappedEntry from '@/components/wrapped/WrappedEntry';
import './tournaments.css';

async function loadTournament(league: LeagueConfig, userId: string) {
  const { data: week, error } = await currentGameweek(league);
  if (error) throw error;
  if (!week) return { round: null, status: 'Тур не назначен', detail: '' };

  const round = week.round ?? (league.slug === 'ucl' && week.id > 100 ? week.id - 100 : week.id);
  const [team, previous, fixtures] = await Promise.all([
    supabase.from('user_teams').select('starters, bench, captain_id, vice_captain_id, transfers_used, transfers_gameweek_id')
      .eq('user_id', userId).eq('league', league.slug).maybeSingle(),
    previousSquad(userId, league.slug, week.id),
    supabase.from('fixtures').select('start_time').eq('season_id', league.seasonId)
      .eq('round', round).order('start_time').limit(1).maybeSingle(),
  ]);
  if (team.error || previous.error || fixtures.error) throw new Error('Не удалось загрузить тур');

  const squad = team.data;
  const ids = [...(squad?.starters ?? []), ...(squad?.bench ?? [])].filter(Number.isFinite);
  const ready = ids.length === 15 && squad?.captain_id && squad?.vice_captain_id;
  const closed = week.deadline_time && Date.now() >= Date.parse(week.deadline_time);
  const date = fixtures.data?.start_time;
  const next = date ? 'Следующие матчи ' + new Date(date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }) : '';
  if (closed) return { round, status: ready ? 'Состав готов' : 'Состав не готов', detail: 'Трансферы закрыты' };
  if (!previous.data || !squad) return { round, status: ready ? 'Состав готов' : 'Собрать состав', detail: next };
  const old = [...(previous.data.starters ?? []), ...(previous.data.bench ?? [])].filter(Number.isFinite);
  const saved = squad.transfers_gameweek_id === week.id ? squad.transfers_used ?? 0 : 0;
  const remaining = Math.max(0, 3 - Math.max(saved, transferCount(old, ids)));
  return { round, status: `${remaining} ${remaining === 1 ? 'трансфер' : remaining ? 'трансфера' : 'трансферов'}`, detail: next };
}

function Tournament({ league }: { league: LeagueConfig }) {
  const [info, setInfo] = useState<Awaited<ReturnType<typeof loadTournament>>>();
  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) {
        if (active) setInfo({ round: null, status: 'Войти', detail: '' });
        return;
      }
      const result = await loadTournament(league, data.session.user.id);
      if (active) setInfo(result);
    }).catch(() => {
      if (active) setInfo({ round: null, status: 'Данные тура недоступны', detail: '' });
    });
    return () => { active = false; };
  }, [league]);

  return (
    <Link href={`/${league.slug}/squad`} className={`tournament-card ${league.slug}`}>
      <span className="tournament-art" />
      <div className="tournament-body">
        <div>
          <b>{league.slug === 'epl' ? 'АПЛ' : 'ЛЧ'}{info?.round && ` · Тур ${info.round}`}</b>
          <h2>{league.slug === 'epl' ? 'Английская Премьер-лига' : league.label}</h2>
        </div>
        <div className="tournament-status">
          <strong>{info?.status ?? 'Загрузка…'}</strong>
          {info?.detail && <span>{info.detail}</span>}
        </div>
        <span className="tournament-action">Мой состав <ArrowRight /></span>
      </div>
    </Link>
  );
}

export default function MainPage() {
  return (
    <div className="tournaments">
      <div className="tournament-title">
        <h1>Выбор <span>турнира</span></h1>
        <span>Сезон 2026/27</span>
      </div>
      <WrappedEntry tournamentHub />
      <div className="tournament-grid">
        <div className="tournament-leagues">
          <Tournament league={LEAGUE_CONFIG.epl} />
          <Tournament league={LEAGUE_CONFIG.ucl} />
        </div>
        <Link href="/epl/predictions" className="tournament-card predictions">
          <img src="/predicts-bg.png" alt="" />
          <div className="tournament-body">
            <div>
              <b>Бонусные очки</b>
              <h2>Предикты</h2>
              <p>Угадывай исходы и отвечай на вопросы тура.</p>
            </div>
            <span className="tournament-action">К предиктам <ArrowRight /></span>
          </div>
        </Link>
      </div>
      <footer>FANTASY &amp; FRIENDS · 26/27</footer>
    </div>
  );
}
