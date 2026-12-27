const TUNIS_TZ = "Africa/Tunis";

export function formatDateTn(date: Date): string {
  return new Intl.DateTimeFormat("fr-TN", {
    timeZone: TUNIS_TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export function formatDateTimeTn(date: Date): string {
  return new Intl.DateTimeFormat("fr-TN", {
    timeZone: TUNIS_TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
