import assert from 'node:assert/strict';
import { effectiveCaptainId, isPastDeadline, resolveCaptaincy } from '../src/lib/squad-safety';

const cutoff = Date.parse('2026-12-30T18:00:00Z');
assert.equal(isPastDeadline('2026-12-30T18:00:00Z', cutoff - 1), false);
assert.equal(isPastDeadline('2026-12-30T18:00:00Z', cutoff), true);
assert.equal(isPastDeadline(null, cutoff), true);
assert.equal(isPastDeadline('invalid', cutoff), true);
assert.deepEqual(resolveCaptaincy([10, 20, 30], 20, null), { captain: 20, vice: 10 });
assert.deepEqual(resolveCaptaincy([10, 20, 30], 20, 20), { captain: 20, vice: 10 });
assert.deepEqual(resolveCaptaincy([10, 20, 30], 90, 30), { captain: 10, vice: 30 });
assert.equal(effectiveCaptainId(10, 20, {10: 1, 20: 90}), 10);
assert.equal(effectiveCaptainId(10, 20, {10: 0, 20: 90}), 20);
assert.equal(effectiveCaptainId(10, 20, {20: 90}), 20);
import { savedEventBonus } from '../src/lib/secret-event';

assert.equal(savedEventBonus('epl', 4, true), 2);
assert.equal(savedEventBonus('epl', 16, true), 2);
assert.equal(savedEventBonus('ucl', 103, true), 2);
assert.equal(savedEventBonus('ucl', 103, null), 0);
assert.equal(savedEventBonus('epl', 17, true), 0);

import { ScoringEngine, type ScoredPlayer } from '../src/lib/scoring';

const player = (
  id: number,
  points: number,
  minutesPlayed: number,
): ScoredPlayer => ({ id, points, minutesPlayed });

const captainPlayedForZero = ScoringEngine.calculateUserTeamScore(
  [player(1, 0, 90), player(2, 5, 90)],
  [],
  1,
  2,
);
assert.equal(
  captainPlayedForZero,
  5,
  'Vice-captain must not inherit the multiplier when captain played for zero points',
);

const viceCaptainFallback = ScoringEngine.calculateUserTeamScore(
  [player(1, 0, 0), player(2, 5, 90)],
  [],
  1,
  2,
);
assert.equal(
  viceCaptainFallback,
  10,
  'Vice-captain must inherit the multiplier when captain did not play',
);

const benchHalfPoints = ScoringEngine.calculateUserTeamScore(
  [player(1, 2, 90)],
  [player(3, 5, 90), player(4, -1, 90)],
  1,
  2,
);
assert.equal(benchHalfPoints, 6, 'Bench points, including negatives, must be halved');

const defenderGoal = ScoringEngine.calculatePlayerPoints('DEF', {
  minutesPlayed: 90,
  goals: 1,
  goalsConcededWhilePlaying: 1,
});
assert.equal(defenderGoal, 8, 'DEF goal plus 90-minute appearance must equal 8');

const midfielderCleanSheet = ScoringEngine.calculatePlayerPoints('MID', {
  minutesPlayed: 60,
  goalsConcededWhilePlaying: 0,
});
assert.equal(
  midfielderCleanSheet,
  3,
  'MID 60-minute appearance plus clean sheet must equal 3',
);

console.log('Scoring tests passed.');
