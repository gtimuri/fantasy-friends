export type SportApiFetch = typeof fetch;

export type SportApiEventResponse = {
  event?: {
    id?: number;
    status?: {
      type?: string;
    };
    homeScore?: {
      current?: number;
    };
    awayScore?: {
      current?: number;
    };
  };
};

export type SportApiLineupsResponse = {
  home?: {
    players?: unknown[];
  };
  away?: {
    players?: unknown[];
  };
};

export type SportApiIncidentsResponse = {
  incidents?: unknown[];
};

export type SportApiStatisticsResponse = {
  statistics?: unknown;
};

export type SportApiMatchPayload = {
  event: SportApiEventResponse;
  lineups: SportApiLineupsResponse;
  incidents: SportApiIncidentsResponse;
  statistics: SportApiStatisticsResponse;
};

const SPORTAPI_HOST = 'sportapi7.p.rapidapi.com';

async function fetchJson<T>(
  url: string,
  apiKey: string,
  fetchImpl: SportApiFetch
): Promise<T> {
  const response = await fetchImpl(url, {
    method: 'GET',
    headers: {
      'x-rapidapi-key': apiKey,
      'x-rapidapi-host': SPORTAPI_HOST,
    },
  });

  if (!response.ok) {
    throw new Error(
      `SportAPI request failed: HTTP ${response.status}`
    );
  }

  return response.json() as Promise<T>;
}

export async function fetchSportApiMatchPayload(
  eventId: number,
  apiKey: string,
  fetchImpl: SportApiFetch = fetch
): Promise<SportApiMatchPayload> {
  if (!apiKey) {
    throw new Error('SportAPI API key is missing');
  }

  const baseUrl =
    `https://${SPORTAPI_HOST}/api/v1/event/${eventId}`;

  const [
    event,
    lineups,
    incidents,
    statistics,
  ] = await Promise.all([
    fetchJson<SportApiEventResponse>(
      baseUrl,
      apiKey,
      fetchImpl
    ),
    fetchJson<SportApiLineupsResponse>(
      `${baseUrl}/lineups`,
      apiKey,
      fetchImpl
    ),
    fetchJson<SportApiIncidentsResponse>(
      `${baseUrl}/incidents`,
      apiKey,
      fetchImpl
    ),
    fetchJson<SportApiStatisticsResponse>(
      `${baseUrl}/statistics`,
      apiKey,
      fetchImpl
    ),
  ]);

  return {
    event,
    lineups,
    incidents,
    statistics,
  };
}
