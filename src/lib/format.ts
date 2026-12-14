export function formatHkd(cents: number): string {
  return `HK$${(cents / 100).toLocaleString("en-HK", {
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDateTime(date: Date | string, locale: string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat(locale === "en" ? "en-HK" : "zh-HK", {
    timeZone: "Asia/Hong_Kong",
    month: "short",
    day: "numeric",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

export function formatTimeRange(start: Date | string, end: Date | string, locale: string): string {
  const s = typeof start === "string" ? new Date(start) : start;
  const e = typeof end === "string" ? new Date(end) : end;
  const loc = locale === "en" ? "en-HK" : "zh-HK";
  const datePart = new Intl.DateTimeFormat(loc, {
    timeZone: "Asia/Hong_Kong",
    month: "short",
    day: "numeric",
    weekday: "short",
  }).format(s);
  const timeFmt = new Intl.DateTimeFormat(loc, {
    timeZone: "Asia/Hong_Kong",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return `${datePart} · ${timeFmt.format(s)}–${timeFmt.format(e)}`;
}
