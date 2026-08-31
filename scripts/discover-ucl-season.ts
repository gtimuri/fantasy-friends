/**
 * Read-only SportAPI diagnostic for UEFA Champions League.
 *
 * Usage:
 *   npx tsx scripts/discover-ucl-season.ts
 *
 * Reads RAPIDAPI_KEY from .env.local and never writes to the database.
 */

import { config } from 'dotenv';

config({ path: '.env.local' });

const API_BASE_URL = 'https://sportapi7.p.rapidapi.com/api/v1';
const RAPIDAPI_HOST = 'sportapi7.p.rapidapi.com';
const TOURNAMENT_ID = 7;
const TARGET_SEASON_PATTERN = /(?:26\s*[\/-]\s*27|2026\s*[\/-]\s*27)/i;

type Season = {
  id: number;
  name?: string;
  year?: string;
};

type Team = {
  id: number;
  name?: string;
  shortName?: string;
};

async function getJson<T>(path: string, apiKey: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'X-RapidAPI-Key': apiKey,
      'X-RapidAPI-Host': RAPIDAPI_HOST,
    },
  });

  if (!response.ok) {
    throw new Error(`SportAPI request failed: ${response.status} ${response.statusText} (${path})`);
  }

  return response.json() as Promise<T>;
}

async function main() {
  const apiKey = process.env.RAPIDAPI_KEY;

  if (!apiKey) {
    throw new Error('RAPIDAPI_KEY is missing. Add it to .env.local before running this script.');
  }

  const seasonsResponse = await getJson<{ seasons?: Season[] }>(
    `/unique-tournament/${TOURNAMENT_ID}/seasons`,
    apiKey,
  );
  const seasons = seasonsResponse.seasons ?? [];

  const season = seasons.find((candidate) =>
    TARGET_SEASON_PATTERN.test(`${candidate.name ?? ''} ${candidate.year ?? ''}`),
  );

  if (!season) {
    const available = seasons
      .slice(0, 10)
      .map((candidate) => `${candidate.id}: ${candidate.name ?? candidate.year ?? 'unnamed'}`)
      .join('\n');

    throw new Error(
      `UEFA Champions League 2026/27 season was not found. Recent seasons:\n${available || 'none'}`,
    );
  }

  const teamsResponse = await getJson<{ teams?: Team[] }>(
    `/unique-tournament/${TOURNAMENT_ID}/season/${season.id}/teams`,
    apiKey,
  );
  const teams = teamsResponse.teams ?? [];

  console.log(
    JSON.stringify(
      {
        tournamentId: TOURNAMENT_ID,
        seasonId: season.id,
        seasonName: season.name ?? season.year ?? null,
        teamCount: teams.length,
        teams: teams.map((team) => ({
          id: team.id,
          name: team.name ?? team.shortName ?? null,
        })),
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
