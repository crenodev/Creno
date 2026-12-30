import { apiFetch } from "./api";
import type {
  GeocodedLocation,
  ReverseGeocodedPlace,
  UserCoordinates,
} from "../types/location";

export const GEOCODING_TIMEOUT_MS = 5000;

const CACHE_TTL_MS =
  24 * 60 * 60 * 1000;

const CACHE_MAX_ENTRIES = 100;

const COORDINATE_PRECISION = 3;

type CacheEntry = {
  place: ReverseGeocodedPlace | null;
  expiresAt: number;
};

type CityCacheEntry = {
  location: GeocodedLocation | null;
  expiresAt: number;
};

type ReverseGeocodeResponse = {
  place: ReverseGeocodedPlace | null;
};

type GeocodeCityResponse = {
  location: GeocodedLocation | null;
};

// Cache mémoire de session uniquement : aucune persistance
// de la position ou du contexte géographique.
const cache = new Map<string, CacheEntry>();

const cityCache = new Map<string, CityCacheEntry>();

function roundCoordinate(value: number): number {
  const factor = 10 ** COORDINATE_PRECISION;

  return Math.round(value * factor) / factor;
}

function getCacheKey(
  coordinates: UserCoordinates,
): string {
  return `${roundCoordinate(
    coordinates.latitude,
  ).toFixed(COORDINATE_PRECISION)},${roundCoordinate(
    coordinates.longitude,
  ).toFixed(COORDINATE_PRECISION)}`;
}

function setCacheEntry(
  key: string,
  place: ReverseGeocodedPlace | null,
) {
  if (cache.has(key)) {
    cache.delete(key);
  }

  while (cache.size >= CACHE_MAX_ENTRIES) {
    const oldestKey = cache.keys().next().value;

    if (oldestKey === undefined) {
      break;
    }

    cache.delete(oldestKey);
  }

  cache.set(key, {
    place,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}

function normalizeCity(city: string): string {
  return city.trim().toLowerCase().replace(/\s+/g, " ");
}

function setCityCacheEntry(
  key: string,
  location: GeocodedLocation | null,
) {
  if (cityCache.has(key)) {
    cityCache.delete(key);
  }

  while (cityCache.size >= CACHE_MAX_ENTRIES) {
    const oldestKey = cityCache.keys().next().value;

    if (oldestKey === undefined) {
      break;
    }

    cityCache.delete(oldestKey);
  }

  cityCache.set(key, {
    location,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}

export function clearGeocodingCache() {
  cache.clear();
  cityCache.clear();
}

export async function reverseGeocodeUserPosition(
  coordinates: UserCoordinates,
): Promise<ReverseGeocodedPlace | null> {
  // Les coordonnées sont arrondies avant l'envoi à l'API.
  const roundedCoordinates: UserCoordinates = {
    latitude: roundCoordinate(coordinates.latitude),
    longitude: roundCoordinate(coordinates.longitude),
    accuracy: coordinates.accuracy,
  };

  const key = getCacheKey(roundedCoordinates);
  const now = Date.now();
  const cached = cache.get(key);

  if (cached) {
    if (cached.expiresAt > now) {
      return cached.place;
    }

    cache.delete(key);
  }

  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    GEOCODING_TIMEOUT_MS,
  );

  try {
    const data = await apiFetch<ReverseGeocodeResponse>(
      "/geocoding/reverse",
      {
        method: "POST",
        signal: controller.signal,
        body: JSON.stringify({
          latitude: roundedCoordinates.latitude,
          longitude: roundedCoordinates.longitude,
        }),
      },
    );

    const place = data.place ?? null;

    setCacheEntry(key, place);

    return place;
  } finally {
    clearTimeout(timer);
  }
}

export async function geocodeCity(
  city: string,
): Promise<GeocodedLocation | null> {
  const trimmedCity = city.trim();
  const key = normalizeCity(trimmedCity);
  const now = Date.now();
  const cached = cityCache.get(key);

  if (cached) {
    if (cached.expiresAt > now) {
      return cached.location;
    }

    cityCache.delete(key);
  }

  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    GEOCODING_TIMEOUT_MS,
  );

  try {
    const data = await apiFetch<GeocodeCityResponse>(
      "/geocoding/city",
      {
        method: "POST",
        signal: controller.signal,
        body: JSON.stringify({
          city: trimmedCity,
        }),
      },
    );

    const location = data.location ?? null;

    setCityCacheEntry(key, location);

    return location;
  } finally {
    clearTimeout(timer);
  }
}
