import type { Studio } from "../../generated/prisma/client.js";

import { prisma } from "../../lib/prisma.js";
import type { GeocodedLocation } from "./geocoding.provider.js";
import { geocodingService } from "./geocoding.service.js";

export type StudioGeocodingSummary = {
  processed: number;
  geocoded: number;
  failed: number;
  skipped: number;
};

type GeocodableStudio = Pick<
  Studio,
  | "id"
  | "address"
  | "postalCode"
  | "city"
  | "latitude"
  | "longitude"
  | "geocodingStatus"
>;

function hasUsableCoordinates(
  studio: Pick<
    Studio,
    "latitude" | "longitude" | "geocodingStatus"
  >,
): boolean {
  return (
    studio.latitude !== null &&
    studio.longitude !== null &&
    (studio.geocodingStatus === "GEOCODED" ||
      studio.geocodingStatus === "MANUAL")
  );
}

async function geocodeStudio(
  studio: GeocodableStudio,
): Promise<Studio> {
  let location: GeocodedLocation | null = null;

  try {
    location =
      await geocodingService.geocodeAddress({
        address: studio.address,
        postalCode: studio.postalCode,
        city: studio.city,
      });
  } catch (error) {
    // Les adresses des studios ne sont pas des positions utilisateur ;
    // on journalise uniquement un identifiant et le type d'erreur.
    console.error(
      `Erreur lors du géocodage du studio ${studio.id} :`,
      error instanceof Error
        ? error.name
        : "erreur inconnue",
    );
  }

  if (location) {
    return prisma.studio.update({
      where: {
        id: studio.id,
      },
      data: {
        latitude: location.latitude,
        longitude: location.longitude,
        geocodedAt: new Date(),
        geocodingStatus: "GEOCODED",
      },
    });
  }

  return prisma.studio.update({
    where: {
      id: studio.id,
    },
    data: {
      latitude: null,
      longitude: null,
      geocodedAt: null,
      geocodingStatus: "FAILED",
    },
  });
}

export async function geocodeStudioById(
  studioId: string,
): Promise<Studio | null> {
  const studio = await prisma.studio.findUnique({
    where: {
      id: studioId,
    },
  });

  if (!studio) {
    return null;
  }

  // Idempotence : un studio déjà géocodé ou corrigé manuellement
  // n'est jamais renvoyé au fournisseur.
  if (hasUsableCoordinates(studio)) {
    return studio;
  }

  return geocodeStudio(studio);
}

/**
 * Variante tolérante aux erreurs pour les contrôleurs :
 * une erreur de géocodage ne doit jamais faire échouer
 * la création ou la modification d'un studio.
 */
export async function tryGeocodeStudioById(
  studioId: string,
): Promise<Studio | null> {
  try {
    return await geocodeStudioById(studioId);
  } catch (error) {
    console.error(
      `Erreur lors de l'enregistrement du géocodage du studio ${studioId} :`,
      error instanceof Error
        ? error.name
        : "erreur inconnue",
    );

    return null;
  }
}

export async function geocodePendingStudios(): Promise<StudioGeocodingSummary> {
  const studios = await prisma.studio.findMany({
    orderBy: {
      createdAt: "asc",
    },
  });

  const summary: StudioGeocodingSummary = {
    processed: 0,
    geocoded: 0,
    failed: 0,
    skipped: 0,
  };

  for (const studio of studios) {
    if (hasUsableCoordinates(studio)) {
      summary.skipped += 1;
      continue;
    }

    const updated = await geocodeStudio(studio);

    summary.processed += 1;

    if (updated.geocodingStatus === "GEOCODED") {
      summary.geocoded += 1;
    } else {
      summary.failed += 1;
    }
  }

  return summary;
}
