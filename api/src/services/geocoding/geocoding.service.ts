import type {
  GeocodingProvider,
  ReverseGeocodedPlace,
  ReverseGeocodingQuery,
} from "./geocoding.provider.js";
import { NominatimGeocodingProvider } from "./nominatim.provider.js";

export const GEOCODING_CACHE_TTL_MS =
  24 * 60 * 60 * 1000;

export const GEOCODING_COORDINATE_PRECISION = 3;

const MAX_CACHE_ENTRIES = 5000;

type CacheEntry = {
  place: ReverseGeocodedPlace | null;
  expiresAt: number;
};

export function roundGeocodingCoordinate(
  value: number,
): number {
  const factor =
    10 ** GEOCODING_COORDINATE_PRECISION;

  return Math.round(value * factor) / factor;
}

function getCacheKey(
  query: ReverseGeocodingQuery,
): string {
  return `${roundGeocodingCoordinate(
    query.latitude,
  ).toFixed(GEOCODING_COORDINATE_PRECISION)},${roundGeocodingCoordinate(
    query.longitude,
  ).toFixed(GEOCODING_COORDINATE_PRECISION)}`;
}

export class GeocodingService {
  private readonly cache = new Map<
    string,
    CacheEntry
  >();

  constructor(
    private readonly provider: GeocodingProvider,
  ) {}

  async reverseGeocode(
    query: ReverseGeocodingQuery,
  ): Promise<ReverseGeocodedPlace | null> {
    // Les coordonnées sont arrondies avant l'envoi au fournisseur
    // et avant la mise en cache.
    const roundedQuery: ReverseGeocodingQuery = {
      latitude: roundGeocodingCoordinate(
        query.latitude,
      ),
      longitude: roundGeocodingCoordinate(
        query.longitude,
      ),
    };

    const key = getCacheKey(roundedQuery);
    const now = Date.now();
    const cached = this.cache.get(key);

    if (cached) {
      if (cached.expiresAt > now) {
        return cached.place;
      }

      this.cache.delete(key);
    }

    const place =
      await this.provider.reverseGeocode(
        roundedQuery,
      );

    this.setCacheEntry(key, place, now);

    return place;
  }

  clearCache() {
    this.cache.clear();
  }

  private setCacheEntry(
    key: string,
    place: ReverseGeocodedPlace | null,
    now: number,
  ) {
    if (this.cache.has(key)) {
      this.cache.delete(key);
    }

    while (
      this.cache.size >= MAX_CACHE_ENTRIES
    ) {
      const oldestKey = this.cache
        .keys()
        .next().value;

      if (oldestKey === undefined) {
        break;
      }

      this.cache.delete(oldestKey);
    }

    this.cache.set(key, {
      place,
      expiresAt: now + GEOCODING_CACHE_TTL_MS,
    });
  }
}

export const geocodingService = new GeocodingService(
  new NominatimGeocodingProvider(),
);
