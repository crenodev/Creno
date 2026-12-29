import { z } from "zod";

export const reverseGeocodeSchema = z.object({
  latitude: z
    .number()
    .finite()
    .min(-90, "La latitude est invalide.")
    .max(90, "La latitude est invalide."),

  longitude: z
    .number()
    .finite()
    .min(-180, "La longitude est invalide.")
    .max(180, "La longitude est invalide."),
});
