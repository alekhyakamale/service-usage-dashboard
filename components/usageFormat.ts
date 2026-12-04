export const integer = new Intl.NumberFormat("en-US");
export const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
export const percent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 2 });
export const changePercent = new Intl.NumberFormat("en-US", {
  style: "percent",
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});
const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
});

export function formatDate(date: string) {
  return dateFormat.format(new Date(date + "T00:00:00Z"));
}

export function formatRange({ start, end }: { start: string; end: string }) {
  return formatDate(start) + " – " + formatDate(end);
}

export function display(value: number | null, format: (value: number) => string) {
  return value === null ? "—" : format(value);
}
