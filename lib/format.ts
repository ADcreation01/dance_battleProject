// Dates are stored in UTC and shown in IST. Money is stored as integer paise.
// Dates are assembled from parts so Node, Workers and browsers print the same text.

const rupees = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

export const formatPrice = (paise: number) => `₹${rupees.format(paise / 100)}`;

const ist = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Kolkata",
  weekday: "short",
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

function parts(iso: string) {
  const found = ist.formatToParts(new Date(iso));
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    found.find((part) => part.type === type)?.value ?? "";
  return {
    weekday: get("weekday"),
    day: get("day"),
    month: get("month"),
    year: get("year"),
    time: `${get("hour")}:${get("minute")} ${get("dayPeriod").toUpperCase()}`,
  };
}

/** "Sat, 26 Dec 2026" */
export function formatDate(iso: string) {
  const p = parts(iso);
  return `${p.weekday}, ${p.day} ${p.month} ${p.year}`;
}

/** "26 Dec" */
export function formatDayMonth(iso: string) {
  const p = parts(iso);
  return `${p.day} ${p.month}`;
}

/** "Dec 2026" */
export function formatMonth(iso: string) {
  const p = parts(iso);
  return `${p.month} ${p.year}`;
}

/** "11:00 AM" */
export const formatTime = (iso: string) => parts(iso).time;

/** Sorts and filters by calendar month in IST, for example "2026-12". */
export function monthKey(iso: string) {
  const shifted = new Date(new Date(iso).getTime() + 5.5 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 7);
}

/** "1:05" */
export function formatClock(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
