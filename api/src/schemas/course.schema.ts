import { z } from "zod";

export const COURSE_DISCIPLINES = [
  "Pilates",
  "Pilates reformer",
  "Workout reformer",
  "Lagree",
] as const;

const editableCourseFields = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Le titre du cours est trop court.")
    .max(100, "Le titre du cours est trop long."),

  discipline: z
    .string()
    .trim()
    .min(2, "La discipline est obligatoire.")
    .max(100, "La discipline est trop longue."),

  description: z
    .string()
    .trim()
    .max(2000, "La description est trop longue.")
    .optional(),

  startAt: z
    .string()
    .refine(
      (value) => !Number.isNaN(Date.parse(value)),
      "La date du cours est invalide.",
    )
    .refine(
      (value) => new Date(value).getTime() > Date.now(),
      "Le cours doit être planifié dans le futur.",
    ),

  durationMinutes: z
    .number()
    .int("La durée doit être un nombre entier.")
    .min(15, "Un cours doit durer au moins 15 minutes.")
    .max(300, "La durée du cours est trop élevée."),

  priceCents: z
    .number()
    .int("Le prix doit être exprimé en centimes.")
    .min(0, "Le prix ne peut pas être négatif."),

  originalPriceCents: z
    .number()
    .int("Le prix initial doit être exprimé en centimes.")
    .min(1, "Le prix initial doit être supérieur à 0.")
    .nullable()
    .optional(),

  capacity: z
    .number()
    .int("La capacité doit être un nombre entier.")
    .min(1, "Le cours doit accepter au moins une personne.")
    .max(500, "La capacité du cours est trop élevée."),

  status: z
    .enum(["DRAFT", "PUBLISHED", "CANCELLED"])
    .optional(),
});

export const createCourseSchema = editableCourseFields
  .extend({
    studioId: z
      .string()
      .uuid("L'identifiant du studio est invalide."),
  })
  .refine(
    (data) =>
      data.originalPriceCents === undefined ||
      data.originalPriceCents === null ||
      data.originalPriceCents > data.priceCents,
    {
      message:
        "Le prix initial doit être strictement supérieur au prix réduit.",
      path: ["originalPriceCents"],
    },
  );

export const updateCourseSchema = editableCourseFields
  .partial()
  .refine(
    (data) => Object.keys(data).length > 0,
    {
      message: "Au moins un champ doit être fourni.",
    },
  )
  .refine(
    (data) =>
      data.originalPriceCents === undefined ||
      data.originalPriceCents === null ||
      data.priceCents === undefined ||
      data.originalPriceCents > data.priceCents,
    {
      message:
        "Le prix initial doit être strictement supérieur au prix réduit.",
      path: ["originalPriceCents"],
    },
  );

const optionalTrimmedString = z
  .string()
  .trim()
  .transform((value) => (value === "" ? undefined : value))
  .optional();

const optionalDisciplines = z.preprocess((value: unknown) => {
  if (value === undefined || value === "") {
    return undefined;
  }

  const rawList = Array.isArray(value)
    ? value.map(String)
    : String(value).split(",");

  const cleaned = rawList
    .map((item) => item.trim())
    .filter((item) => item.length > 0);

  return cleaned.length > 0 ? cleaned : undefined;
}, z.array(z.string()).optional());

const optionalPriceCents = z.preprocess(
  (value: unknown) =>
    value === "" || value === undefined ? undefined : Number(value),
  z
    .number()
    .int("Le prix doit être exprimé en centimes.")
    .min(0, "Le prix ne peut pas être négatif.")
    .optional(),
);

const optionalDateString = z
  .string()
  .trim()
  .transform((value) => (value === "" ? undefined : value))
  .refine(
    (value) => value === undefined || !Number.isNaN(Date.parse(value)),
    "La date est invalide.",
  )
  .optional();

export const publicCoursesQuerySchema = z
  .object({
    q: optionalTrimmedString,
    discipline: optionalTrimmedString,
    disciplines: optionalDisciplines,
    city: optionalTrimmedString,
    minPriceCents: optionalPriceCents,
    maxPriceCents: optionalPriceCents,
    dateFrom: optionalDateString,
    dateTo: optionalDateString,
    sort: z
      .enum(["date_asc", "price_asc", "price_desc"])
      .optional()
      .default("date_asc"),
  })
  .refine(
    (data) =>
      data.minPriceCents === undefined ||
      data.maxPriceCents === undefined ||
      data.minPriceCents <= data.maxPriceCents,
    {
      message: "Le prix minimum ne peut pas dépasser le prix maximum.",
      path: ["minPriceCents"],
    },
  )
  .refine(
    (data) =>
      data.dateFrom === undefined ||
      data.dateTo === undefined ||
      new Date(data.dateFrom).getTime() <= new Date(data.dateTo).getTime(),
    {
      message: "La date de début doit être antérieure à la date de fin.",
      path: ["dateFrom"],
    },
  );