import type {
  ForwardGeocodingQuery,
  GeocodedLocation,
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

type ForwardCacheEntry = {
  location: GeocodedLocation | null;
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

function normalizeForwardPart(
  value: string,
): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function getForwardCacheKey(
  query: ForwardGeocodingQuery,
): string {
  return [
    normalizeForwardPart(query.address),
    normalizeForwardPart(query.postalCode),
    normalizeForwardPart(query.city),
  ].join("|");
}

export class GeocodingService {
  private readonly cache = new Map<
    string,
    CacheEntry
  >();

  private readonly forwardCache = new Map<
    string,
    ForwardCacheEntry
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

  async geocodeAddress(
    query: ForwardGeocodingQuery,
  ): Promise<GeocodedLocation | null> {
    const normalizedQuery: ForwardGeocodingQuery = {
      address: query.address.trim(),
      postalCode: query.postalCode.trim(),
      city: query.city.trim(),
    };

    const key = getForwardCacheKey(normalizedQuery);
    const now = Date.now();
    const cached = this.forwardCache.get(key);

    if (cached) {
      if (cached.expiresAt > now) {
        return cached.location;
      }

      this.forwardCache.delete(key);
    }

    const location =
      await this.provider.geocodeAddress(
        normalizedQuery,
      );

    this.setForwardCacheEntry(key, location, now);

    return location;
  }

  clearCache() {
    this.cache.clear();
    this.forwardCache.clear();
  }

  private setForwardCacheEntry(
    key: string,
    location: GeocodedLocation | null,
    now: number,
  ) {
    if (this.forwardCache.has(key)) {
      this.forwardCache.delete(key);
    }

    while (
      this.forwardCache.size >= MAX_CACHE_ENTRIES
    ) {
      const oldestKey = this.forwardCache
        .keys()
        .next().value;

      if (oldestKey === undefined) {
        break;
      }

      this.forwardCache.delete(oldestKey);
    }

    this.forwardCache.set(key, {
      location,
      expiresAt: now + GEOCODING_CACHE_TTL_MS,
    });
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
