/** Wall-clock parts of an instant in a time zone, as "YYYY-MM-DDTHH:mm". */
export const toLocal = (date: Date, timeZone: string) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone, dateStyle: "short", timeStyle: "short" }).format(date).replace(" ", "T");

/** Turns a datetime-local value typed in a time zone into an ISO instant. */
export function zonedToIso(local: string, timeZone: string) {
  const guess = Date.parse(`${local}:00Z`);
  const offset = Date.parse(`${toLocal(new Date(guess), timeZone)}:00Z`) - guess;
  return new Date(guess - offset).toISOString();
}
