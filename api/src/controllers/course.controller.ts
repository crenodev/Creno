import type {
  Request,
  Response,
} from "express";

import { prisma } from "../lib/prisma.js";
import {
  createCourseSchema,
  publicCoursesQuerySchema,
  updateCourseSchema,
} from "../schemas/course.schema.js";

export async function createCourse(
  request: Request,
  response: Response,
) {
  try {
    if (!request.auth) {
      return response.status(401).json({
        message: "Authentification requise.",
      });
    }

    const validation = createCourseSchema.safeParse(
      request.body,
    );

    if (!validation.success) {
      return response.status(400).json({
        message: "Les données envoyées sont invalides.",
        errors: validation.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    const {
      studioId,
      title,
      discipline,
      description,
      startAt,
      durationMinutes,
      priceCents,
      originalPriceCents,
      capacity,
      status,
    } = validation.data;

    const studio = await prisma.studio.findFirst({
      where: {
        id: studioId,
        ownerId: request.auth.userId,
      },
    });

    if (!studio) {
      return response.status(404).json({
        message: "Studio introuvable.",
      });
    }

    const course = await prisma.course.create({
      data: {
        studioId: studio.id,
        title,
        discipline,
        description: description ?? null,
        startAt: new Date(startAt),
        durationMinutes,
        priceCents,
        originalPriceCents: originalPriceCents ?? null,
        capacity,
        status: status ?? "DRAFT",
      },

      include: {
        studio: {
          select: {
            id: true,
            name: true,
            city: true,
          },
        },
      },
    });

    return response.status(201).json({
      message: "Cours créé avec succès.",
      course,
    });
  } catch (error) {
    console.error(
      "Erreur lors de la création du cours :",
      error,
    );

    return response.status(500).json({
      message: "Une erreur interne est survenue.",
    });
  }
}

export async function getMyCourses(
  request: Request,
  response: Response,
) {
  try {
    if (!request.auth) {
      return response.status(401).json({
        message: "Authentification requise.",
      });
    }

    const courses = await prisma.course.findMany({
      where: {
        studio: {
          is: {
            ownerId: request.auth.userId,
          },
        },
      },

      include: {
        studio: {
          select: {
            id: true,
            name: true,
            city: true,
          },
        },
      },

      orderBy: {
        startAt: "asc",
      },
    });

    return response.status(200).json({
      courses,
    });
  } catch (error) {
    console.error(
      "Erreur lors de la récupération des cours :",
      error,
    );

    return response.status(500).json({
      message: "Une erreur interne est survenue.",
    });
  }
}

export async function getPublicCourses(
  request: Request,
  response: Response,
) {
  try {
    const validation = publicCoursesQuerySchema.safeParse(
      request.query,
    );

    if (!validation.success) {
      return response.status(400).json({
        message: "Les filtres de recherche sont invalides.",
        errors: validation.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    const {
      q,
      discipline,
      disciplines,
      city,
      minPriceCents,
      maxPriceCents,
      dateFrom,
      dateTo,
      sort,
    } = validation.data;

    const now = new Date();
    const minDate =
      dateFrom && new Date(dateFrom).getTime() > now.getTime()
        ? new Date(dateFrom)
        : now;

    const orderBy =
      sort === "price_asc"
        ? { priceCents: "asc" as const }
        : sort === "price_desc"
          ? { priceCents: "desc" as const }
          : { startAt: "asc" as const };

    const [bounds, courses] = await Promise.all([
      prisma.course.aggregate({
        where: {
          status: "PUBLISHED",
          startAt: {
            gte: now,
          },
        },
        _min: {
          priceCents: true,
          startAt: true,
        },
        _max: {
          priceCents: true,
          startAt: true,
        },
      }),

      prisma.course.findMany({
        where: {
          status: "PUBLISHED",

          startAt: {
            gte: minDate,
            ...(dateTo ? { lte: new Date(dateTo) } : {}),
          },

          ...(disciplines && disciplines.length > 0
            ? {
                discipline: {
                  in: disciplines,
                },
              }
            : discipline
              ? {
                  discipline: {
                    contains: discipline,
                  },
                }
              : {}),

          ...(city
            ? {
                studio: {
                  is: {
                    city: {
                      contains: city,
                    },
                  },
                },
              }
            : {}),

          ...(minPriceCents !== undefined || maxPriceCents !== undefined
            ? {
                priceCents: {
                  ...(minPriceCents !== undefined
                    ? { gte: minPriceCents }
                    : {}),
                  ...(maxPriceCents !== undefined
                    ? { lte: maxPriceCents }
                    : {}),
                },
              }
            : {}),

          ...(q
            ? {
                OR: [
                  { title: { contains: q } },
                  { discipline: { contains: q } },
                  {
                    studio: {
                      is: {
                        name: { contains: q },
                      },
                    },
                  },
                ],
              }
            : {}),
        },

        include: {
          studio: {
            select: {
              id: true,
              name: true,
              city: true,
            },
          },

          _count: {
            select: {
              reservations: {
                where: {
                  status: {
                    in: ["PENDING", "PAID"],
                  },
                },
              },
            },
          },
        },

        orderBy,
      }),
    ]);

    const coursesWithAvailability = courses.map(
      ({ _count, ...course }) => ({
        ...course,

        availablePlaces: Math.max(
          course.capacity - _count.reservations,
          0,
        ),
      }),
    );

    return response.status(200).json({
      courses: coursesWithAvailability,
      meta: {
        minPriceCents: bounds._min.priceCents ?? null,
        maxPriceCents: bounds._max.priceCents ?? null,
        minStartAt: bounds._min.startAt
          ? bounds._min.startAt.toISOString()
          : null,
        maxStartAt: bounds._max.startAt
          ? bounds._max.startAt.toISOString()
          : null,
      },
    });
  } catch (error) {
    console.error(
      "Erreur lors de la récupération du catalogue :",
      error,
    );

    return response.status(500).json({
      message: "Une erreur interne est survenue.",
    });
  }
}

export async function getCourseById(
  request: Request,
  response: Response,
) {
  try {
    const { id } = request.params;

    if (typeof id !== "string") {
      return response.status(400).json({
        message:
          "Identifiant de cours invalide.",
      });
    }

    const course =
      await prisma.course.findFirst({
        where: {
          id,
          status: "PUBLISHED",
        },

        include: {
          studio: {
            select: {
              id: true,
              name: true,
              description: true,
              address: true,
              postalCode: true,
              city: true,
            },
          },

          _count: {
            select: {
              reservations: {
                where: {
                  status: {
                    in: [
                      "PENDING",
                      "PAID",
                    ],
                  },
                },
              },
            },
          },
        },
      });

    if (!course) {
      return response.status(404).json({
        message: "Cours introuvable.",
      });
    }

    const {
      _count,
      ...courseData
    } = course;

    return response.status(200).json({
      course: {
        ...courseData,

        availablePlaces: Math.max(
          course.capacity -
            _count.reservations,
          0,
        ),
      },
    });
  } catch (error) {
    console.error(
      "Erreur lors de la récupération du cours :",
      error,
    );

    return response.status(500).json({
      message:
        "Une erreur interne est survenue.",
    });
  }
}

export async function updateCourse(
  request: Request,
  response: Response,
) {
  try {
    if (!request.auth) {
      return response.status(401).json({
        message: "Authentification requise.",
      });
    }

    const { id } = request.params;

    if (typeof id !== "string") {
      return response.status(400).json({
        message: "Identifiant de cours invalide.",
      });
    }

    const validation = updateCourseSchema.safeParse(
      request.body,
    );

    if (!validation.success) {
      return response.status(400).json({
        message: "Les données envoyées sont invalides.",
        errors: validation.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    const existingCourse =
      await prisma.course.findFirst({
        where: {
          id,

          studio: {
            is: {
              ownerId: request.auth.userId,
            },
          },
        },
      });

    if (!existingCourse) {
      return response.status(404).json({
        message: "Cours introuvable.",
      });
    }

    const nextPriceCents =
      validation.data.priceCents ?? existingCourse.priceCents;
    const nextOriginalPriceCents =
      validation.data.originalPriceCents !== undefined
        ? validation.data.originalPriceCents
        : existingCourse.originalPriceCents;

    if (
      nextOriginalPriceCents !== null &&
      nextOriginalPriceCents <= nextPriceCents
    ) {
      return response.status(400).json({
        message:
          "Le prix initial doit être strictement supérieur au prix réduit.",
      });
    }

    // Si l'owner veut modifier la capacité,
    // on vérifie qu'elle ne devient pas inférieure
    // au nombre de réservations actives.
    if (validation.data.capacity !== undefined) {
      const occupiedPlaces =
        await prisma.reservation.count({
          where: {
            courseId: existingCourse.id,

            status: {
              in: [
                "PENDING",
                "PAID",
              ],
            },
          },
        });

      if (
        validation.data.capacity <
        occupiedPlaces
      ) {
        return response.status(409).json({
          message:
            `La capacité ne peut pas être inférieure aux ${occupiedPlaces} réservations actives.`,
        });
      }
    }

    const {
      startAt,
      ...otherFields
    } = validation.data;

    const course =
      await prisma.course.update({
        where: {
          id: existingCourse.id,
        },

        data: {
          ...otherFields,

          ...(startAt
            ? {
                startAt: new Date(startAt),
              }
            : {}),
        },

        include: {
          studio: {
            select: {
              id: true,
              name: true,
              city: true,
            },
          },
        },
      });

    return response.status(200).json({
      message: "Cours modifié avec succès.",
      course,
    });
  } catch (error) {
    console.error(
      "Erreur lors de la modification du cours :",
      error,
    );

    return response.status(500).json({
      message: "Une erreur interne est survenue.",
    });
  }
}