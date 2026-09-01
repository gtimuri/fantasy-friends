import assert from 'node:assert/strict';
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
