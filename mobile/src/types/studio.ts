export const COURSE_DISCIPLINES = [
  "Pilates",
  "Pilates reformer",
  "Workout reformer",
  "Lagree",
] as const;

export type CourseDiscipline = (typeof COURSE_DISCIPLINES)[number];

export type OwnerStudio = {
  id: string;
  ownerId: string;
  name: string;
  description: string | null;
  address: string;
  postalCode: string;
  city: string;
  phone: string | null;
  disciplines: CourseDiscipline[];
  createdAt: string;
  updatedAt: string;

  _count: {
    courses: number;
  };
};

export type MyStudiosResponse = {
  studios: OwnerStudio[];
};

export type StudioMutationResponse = {
  message: string;
  studio: OwnerStudio;
};