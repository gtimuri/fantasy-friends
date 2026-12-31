import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import PlayerAvatar from '@/components/PlayerAvatar';
import type { Player, UpcomingFixture } from './page';

interface Props {
  outgoing?: Player;
  incoming?: Player;
  alreadyRemoved: boolean;
  purchaseBlocked: string;
  reviewOnly: boolean;
  onExitReview: () => void;
  fixtures: UpcomingFixture[];
  seasonFixtures: number[];
  round: number | string;
  budget: number;
  available: number;
  transfers: number | null;
  transfersAfter: number | null;
  limitExceeded: boolean;
  closed: boolean;
  onInfo: (player: Player) => void;
  onTransfer: () => void;
  onSave?: () => void;
  onReset?: () => void;
  onRemove?: () => void;
  onClear?: () => void;
}

interface MatchStats {
  player_id: number;
  minutes_played: number;
  goals: number;
  assists: number;
  points_earned: number;
}

const format = (value: number) => value.toFixed(1).replace('.', ',');
const money = (value: number) => format(value) + ' млн';

export default function MarketComparison({
  outgoing, incoming, alreadyRemoved, purchaseBlocked, reviewOnly, fixtures, seasonFixtures, round, budget, available, transfers, transfersAfter, limitExceeded, closed,
  onInfo, onTransfer, onExitReview, onSave, onReset, onRemove, onClear,
}: Props) {
  const [stats, setStats] = useState<MatchStats[]>([]);
  useEffect(() => {
    const ids = [outgoing?.id, incoming?.id].filter(id => id !== undefined);
    if (!ids.length || !seasonFixtures.length) return;
    let cancelled = false;
    async function loadStats() {
      const { data } = await supabase.from('player_match_stats')
        .select('player_id, minutes_played, goals, assists, points_earned')
        .in('fixture_id', seasonFixtures)
        .in('player_id', ids);
      if (!cancelled) setStats(data ?? []);
    }
    loadStats();
    return () => { cancelled = true; };
  }, [outgoing?.id, incoming?.id, seasonFixtures]);

  function values(player?: Player) {
    const matches = stats.filter(row => row.player_id === player?.id && row.minutes_played > 0);
    const sum = (field: keyof MatchStats) => matches.length && matches.every(row => row[field] != null)
      ? matches.reduce((total, row) => total + row[field], 0) : null;
    const points = sum('points_earned');
    return [player?.total_points, points === null ? null : format(points / matches.length),
      sum('minutes_played'), sum('goals'), sum('assists')];
  }

  const before = values(outgoing);
  const after = values(incoming);
  const remaining = incoming ? Number((available - (incoming.price ?? 0)).toFixed(1)) : null;
  const wrongPosition = outgoing && incoming && outgoing.position !== incoming.position;
  const canTransfer = incoming && !closed && !reviewOnly && !wrongPosition && remaining !== null && !limitExceeded && !purchaseBlocked;

  return (
    <aside id="market-comparison" className="squad-panel" tabIndex={-1} aria-label="Сравнение трансфера">
      <div className="market-heading">
        <div><b className="squad-kicker">Transfer Lab</b><h2>Сравнение игроков</h2></div>
        <span>По желанию</span>
      </div>
      <div className="market-players">
        {[outgoing, incoming].map((player, index) => (
          <div key={index} className="market-player">
            <b>{index ? 'На вход' : 'На выход'}</b>
            {player ? (
              <>
                <PlayerAvatar id={player.id} name={player.name} className="market-photo" />
                <strong>{player.name}</strong>
                <span>{player.teams?.name}</span>
                <strong>{money(player.price ?? 0)}</strong>
                <button onClick={() => onInfo(player)}>Карточка ↗</button>
              </>
            ) : <><span className="market-empty">+</span>{index ? 'Выбери игрока' : 'Свободное место'}</>}
          </div>
        ))}
      </div>
      <h3>Статистика <small>За сезон</small></h3>
      {['Очки', 'Ср. за матч', 'Минуты', 'Голы', 'Ассисты'].map((label, index) => (
        <div key={label} className="market-stat">
          <span>{label}</span><b>{before[index] ?? '—'}</b><b>{after[index] ?? '—'}</b>
        </div>
      ))}
      <h3>Ближайшие матчи <small>Тур {round}</small></h3>
      <div className="market-fixtures">
        {[outgoing, incoming].map((player, index) => {
          const match = fixtures.find(f => f.homeTeamId === player?.team_id || f.awayTeamId === player?.team_id);
          const home = match?.homeTeamId === player?.team_id;
          return (
            <div key={index}>
              {match ? (
                <>
                  <b>{home ? 'Дома' : 'В гостях'}</b>
                  <strong>{home ? match.awayTeam : match.homeTeam}</strong>
                  <small>{new Date(match.startTime).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small>
                </>
              ) : player ? 'Нет данных о матче' : 'Выбери игрока'}
            </div>
          );
        })}
      </div>
      <h3>Финансы</h3>
      <div className="squad-ready">Сейчас в бюджете <strong>{money(budget)}</strong></div>
      <div className="squad-ready">Продажа <strong>{outgoing ? (alreadyRemoved ? 'Учтена' : '+' + money(outgoing.price ?? 0)) : '—'}</strong></div>
      <div className="squad-ready">Покупка <strong>{incoming ? '−' + money(incoming.price ?? 0) : '—'}</strong></div>
      <div className="market-total">Остаток после <strong>{remaining === null ? '—' : money(remaining)}</strong></div>
      <div className="squad-ready">Лимит после <strong>{transfers === null ? 'Без лимита' : (canTransfer ? transfersAfter : transfers) + ' / 3'}</strong></div>
      {purchaseBlocked && !closed && !reviewOnly && <p className="squad-alert">{purchaseBlocked}.</p>}
      {limitExceeded && <p className="squad-alert">Лимит трансферов исчерпан.</p>}
      {wrongPosition && <p className="squad-alert">Выбери игрока той же позиции.</p>}
      {remaining !== null && remaining < 0 && <p className="squad-alert">Не хватает {money(-remaining)}.</p>}
      <button className="squad-button primary" onClick={onTransfer} disabled={!canTransfer}>
        {closed ? 'Дедлайн закрыт' : reviewOnly ? 'Просмотр пары' : 'Добавить в пакет'}
      </button>
      {reviewOnly && <button className="squad-button" onClick={onExitReview}>Вернуться к подбору</button>}
      {onSave && <button className="squad-button highlight" onClick={onSave}>Сохранить состав</button>}
      {onReset && <button className="squad-button" onClick={onReset}>Сбросить изменения</button>}
      {onRemove && <button className="squad-button" onClick={onRemove}>Убрать {outgoing?.name}</button>}
      {onClear && <button className="squad-button" onClick={onClear}>Очистить поле</button>}
    </aside>
  );
}
