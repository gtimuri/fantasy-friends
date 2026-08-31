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

    const incidents =
      payload.incidents.incidents ?? [];

    const samplePlayer =
      [...homePlayers, ...awayPlayers][0] as
        | Record<string, unknown>
        | undefined;

    const sampleStatistics =
      samplePlayer &&
      typeof samplePlayer.statistics === 'object' &&
      samplePlayer.statistics !== null
        ? Object.keys(
            samplePlayer.statistics as Record<string, unknown>
          ).sort()
        : [];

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
        totalPlayers:
          homePlayers.length + awayPlayers.length,
        samplePlayerStatisticsKeys: sampleStatistics,
      },
      incidents: {
        count: incidents.length,
      },
      statistics: {
        present:
          payload.statistics.statistics !== undefined,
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
