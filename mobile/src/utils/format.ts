export function formatPrice(
  priceCents: number,
): string {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
  }).format(priceCents / 100);
}

export function getDiscountPercent(
  priceCents: number,
  originalPriceCents: number | null | undefined,
): number | null {
  if (
    originalPriceCents === null ||
    originalPriceCents === undefined ||
    originalPriceCents <= priceCents ||
    originalPriceCents <= 0
  ) {
    return null;
  }

  return Math.round(
    ((originalPriceCents - priceCents) / originalPriceCents) * 100,
  );
}

export function formatCourseDate(
  value: string,
): string {
  const date = new Date(value);

  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}