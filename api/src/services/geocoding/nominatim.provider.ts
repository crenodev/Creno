import type {
  ForwardGeocodingQuery,
  GeocodedLocation,
  GeocodingProvider,
  ReverseGeocodedPlace,
  ReverseGeocodingQuery,
} from "./geocoding.provider.js";

const DEFAULT_BASE_URL =
  "https://nominatim.openstreetmap.org";

const DEFAULT_USER_AGENT =
  "Creno/1.0 (contact@creno.example)";

const REQUEST_TIMEOUT_MS = 5000;

// Contrainte d'utilisation de Nominatim : 1 requête maximum par seconde.
const MIN_REQUEST_INTERVAL_MS = 1000;

type NominatimAddress = Record<string, unknown>;

type NominatimReverseResponse = {
  error?: unknown;
  address?: unknown;
};

type NominatimSearchResult = {
  lat?: unknown;
  lon?: unknown;
};

function parseCoordinate(
  value: unknown,
): number | null {
  const coordinate =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number(value)
        : Number.NaN;

  return Number.isFinite(coordinate)
    ? coordinate
    : null;
}

function parseSearchResults(
  payload: unknown,
): GeocodedLocation | null {
  if (!Array.isArray(payload)) {
    return null;
  }

  for (const item of payload) {
    if (typeof item !== "object" || item === null) {
      continue;
    }

    const result = item as NominatimSearchResult;
    const latitude = parseCoordinate(result.lat);
    const longitude = parseCoordinate(result.lon);

    if (
      latitude !== null &&
      longitude !== null &&
      latitude >= -90 &&
      latitude <= 90 &&
      longitude >= -180 &&
      longitude <= 180
    ) {
      return { latitude, longitude };
    }
  }

  return null;
}

function pickString(
  address: NominatimAddress,
  keys: string[],
): string | null {
  for (const key of keys) {
    const value = address[key];

    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }

  return null;
}

function parsePlace(
  payload: NominatimReverseResponse,
): ReverseGeocodedPlace | null {
  if (
    payload.error ||
    typeof payload.address !== "object" ||
    payload.address === null
  ) {
    return null;
  }

  const address = payload.address as NominatimAddress;

  const city = pickString(address, [
    "city",
    "town",
    "village",
    "municipality",
    "hamlet",
  ]);

  const postalCode =
    pickString(address, ["postcode"]) ?? null;

  const district = pickString(address, [
    "city_district",
    "suburb",
    "quarter",
    "neighbourhood",
    "borough",
  ]);

  if (!city && !postalCode && !district) {
    return null;
  }

  return {
    city,
    postalCode,
    district,
  };
}

function sleep(delayMs: number) {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, delayMs);
  });
}

// File d'attente partagée pour appliquer la limite de 1 requête/seconde.
let queue: Promise<void> = Promise.resolve();

let lastRequestStartedAt = 0;

async function waitForRateLimitSlot(): Promise<void> {
  const previous = queue;

  let release: () => void = () => {};

  queue = new Promise<void>((resolve) => {
    release = resolve;
  });

  await previous;

  try {
    const elapsed = Date.now() - lastRequestStartedAt;
    const delay = MIN_REQUEST_INTERVAL_MS - elapsed;

    if (delay > 0) {
      await sleep(delay);
    }

    lastRequestStartedAt = Date.now();
  } finally {
    release();
  }
}

type NominatimProviderOptions = {
  baseUrl?: string;
  userAgent?: string;
};

export class NominatimGeocodingProvider
  implements GeocodingProvider
{
  private readonly baseUrl: string;
  private readonly userAgent: string;

  constructor(options: NominatimProviderOptions = {}) {
    this.baseUrl = (
      options.baseUrl ??
      process.env.NOMINATIM_BASE_URL ??
      DEFAULT_BASE_URL
    ).replace(/\/$/, "");

    this.userAgent =
      options.userAgent ??
      process.env.GEOCODING_USER_AGENT ??
      DEFAULT_USER_AGENT;
  }

  async reverseGeocode({
    latitude,
    longitude,
  }: ReverseGeocodingQuery): Promise<ReverseGeocodedPlace | null> {
    await waitForRateLimitSlot();

    const params = new URLSearchParams({
      format: "jsonv2",
      lat: latitude.toFixed(3),
      lon: longitude.toFixed(3),
      addressdetails: "1",
      "accept-language": "fr",
    });

    const response = await fetch(
      `${this.baseUrl}/reverse?${params.toString()}`,
      {
        headers: {
          "User-Agent": this.userAgent,
          Accept: "application/json",
          "Accept-Language": "fr",
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      },
    );

    if (!response.ok) {
      throw new Error(
        `Nominatim a répondu avec le statut ${response.status}.`,
      );
    }

    const payload =
      (await response.json()) as NominatimReverseResponse;

    return parsePlace(payload);
  }

  async geocodeAddress({
    address,
    postalCode,
    city,
  }: ForwardGeocodingQuery): Promise<GeocodedLocation | null> {
    await waitForRateLimitSlot();

    const params = new URLSearchParams({
      format: "jsonv2",
      street: address,
      postalcode: postalCode,
      city,
      country: "France",
      limit: "1",
      addressdetails: "0",
      "accept-language": "fr",
    });

    const response = await fetch(
      `${this.baseUrl}/search?${params.toString()}`,
      {
        headers: {
          "User-Agent": this.userAgent,
          Accept: "application/json",
          "Accept-Language": "fr",
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      },
    );

    if (!response.ok) {
      throw new Error(
        `Nominatim a répondu avec le statut ${response.status}.`,
      );
    }

    const payload: unknown =
      await response.json();

    return parseSearchResults(payload);
  }
}
