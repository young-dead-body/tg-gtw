const LOCALE = "ru-RU";

/** Format an ISO-8601 / RFC3339 string to the user's local timezone. */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso; // fallback
  return d.toLocaleString(LOCALE);
}
