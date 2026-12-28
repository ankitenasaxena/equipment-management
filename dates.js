// Date-only values follow the server's local calendar, independent of the UTC offset.
export function localDate(daysFromToday = 0) {
  const now = new Date();
  const date = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + daysFromToday);
  return new Date(date).toISOString().slice(0, 10);
}
