export function formatPrice(
  priceCents: number,
): string {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
  }).format(priceCents / 100);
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

export function formatDistanceKm(
  distanceKm: number,
): string {
  const meters = Math.round(distanceKm * 1000);

  if (meters < 1000) {
    return `${meters} m`;
  }

  return `${new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 1,
  }).format(distanceKm)} km`;
}