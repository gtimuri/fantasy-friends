import { NextResponse } from 'next/server';
import { fetchSportApiMatchPayload } from '@/lib/sportapi-client';

export const dynamic = 'force-dynamic';

function isAuthorized(request: Request): boolean {
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret) {
    return false;
  }

  return (
    request.headers.get('authorization') ===
    `Bearer ${cronSecret}`
  );
}

function objectKeys(value: unknown): string[] {
  if (
    typeof value !== 'object' ||
    value === null ||
    Array.isArray(value)
  ) {
    return [];
  }

  return Object.keys(value);
}

function uniqueSorted(values: string[]): string[] {
  return [...new Set(values)].sort();
}

function valueCounts(values: unknown[]): Record<string, number> {
  const counts: Record<string, number> = {};

  for (const value of values) {
    const key =
      value === null || value === undefined
        ? 'null'
        : String(value);

    counts[key] = (counts[key] ?? 0) + 1;
  }

  return counts;
}

export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized' },
      { status: 401 }
    );
  }

  const apiKey = process.env.RAPIDAPI_KEY;

  if (!apiKey) {
    return NextResponse.json(
      {
        success: false,
        error: 'RAPIDAPI_KEY is missing',
      },
      { status: 500 }
    );
  }

  const url = new URL(request.url);
  const eventId = Number(url.searchParams.get('eventId'));

  if (!Number.isInteger(eventId) || eventId <= 0) {
    return NextResponse.json(
      {
        success: false,
        error: 'Valid eventId is required',
      },
      { status: 400 }
    );
  }

  try {
    const payload = await fetchSportApiMatchPayload(
      eventId,
      apiKey
    );

    const homePlayers =
      payload.lineups.home?.players ?? [];

    const awayPlayers =
      payload.lineups.away?.players ?? [];

    const allPlayers = [
      ...homePlayers,
      ...awayPlayers,
    ] as Record<string, unknown>[];

    const incidents =
      (payload.incidents.incidents ?? []) as Record<
        string,
        unknown
      >[];

    const playerObjectKeys = uniqueSorted(
      allPlayers.flatMap((player) => objectKeys(player))
    );

    const statisticObjects = allPlayers
      .map((player) => player.statistics)
      .filter(
        (
          statistics
        ): statistics is Record<string, unknown> =>
          typeof statistics === 'object' &&
          statistics !== null &&
          !Array.isArray(statistics)
      );

    const playerStatisticKeys = uniqueSorted(
      statisticObjects.flatMap((statistics) =>
        Object.keys(statistics)
      )
    );

    const statisticCoverage = Object.fromEntries(
      playerStatisticKeys.map((key) => [
        key,
        statisticObjects.filter(
          (statistics) =>
            statistics[key] !== undefined &&
            statistics[key] !== null
        ).length,
      ])
    );

    const incidentObjectKeys = uniqueSorted(
      incidents.flatMap((incident) =>
        Object.keys(incident)
      )
    );

    const incidentTypes = valueCounts(
      incidents.map((incident) => incident.incidentType)
    );

    const incidentClasses = valueCounts(
      incidents.map((incident) => incident.incidentClass)
    );

    const ownGoalValues = valueCounts(
      incidents.map((incident) => incident.isOwnGoal)
    );

    const statisticsRoot = payload.statistics.statistics;

    return NextResponse.json({
      success: true,
      mode: 'read-only',
      writeOperationsExecuted: 0,
      eventId,

      event: {
        status:
          payload.event.event?.status?.type ?? null,
        homeScore:
          payload.event.event?.homeScore?.current ?? null,
        awayScore:
          payload.event.event?.awayScore?.current ?? null,
      },

      lineups: {
        homePlayers: homePlayers.length,
        awayPlayers: awayPlayers.length,
        totalPlayers: allPlayers.length,

        playerObjectKeys,

        playerStatisticKeys,

        statisticCoverage,
      },

      incidents: {
        count: incidents.length,
        objectKeys: incidentObjectKeys,
        types: incidentTypes,
        classes: incidentClasses,
        ownGoalValues,
      },

      matchStatistics: {
        type: Array.isArray(statisticsRoot)
          ? 'array'
          : typeof statisticsRoot,
        rootKeys: objectKeys(statisticsRoot),
        arrayLength: Array.isArray(statisticsRoot)
          ? statisticsRoot.length
          : null,
        arrayItemKeys: Array.isArray(statisticsRoot)
          ? uniqueSorted(
              statisticsRoot.flatMap((item) =>
                objectKeys(item)
              )
            )
          : [],
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Unknown SportAPI error',
      },
      { status: 502 }
    );
  }
}
