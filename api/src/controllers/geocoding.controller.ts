import type {
  Request,
  Response,
} from "express";

import { reverseGeocodeSchema } from "../schemas/geocoding.schema.js";
import { geocodingService } from "../services/geocoding/geocoding.service.js";

export async function reverseGeocode(
  request: Request,
  response: Response,
) {
  const validation = reverseGeocodeSchema.safeParse(
    request.body,
  );

  if (!validation.success) {
    return response.status(400).json({
      message: "Les coordonnées envoyées sont invalides.",
      errors: validation.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  try {
    const place =
      await geocodingService.reverseGeocode(
        validation.data,
      );

    return response.status(200).json({
      place,
    });
  } catch (error) {
    // Ne jamais journaliser les coordonnées.
    console.error(
      "Erreur lors du géocodage inversé :",
      error instanceof Error
        ? error.name
        : "erreur inconnue",
    );

    return response.status(502).json({
      message:
        "Le service de géocodage est momentanément indisponible.",
    });
  }
}
