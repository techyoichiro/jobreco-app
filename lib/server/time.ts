const TOKYO_OFFSET_MS = 9 * 60 * 60 * 1000;
const FIVE_MS = 5 * 60 * 1000;
const DAYS = ["日", "月", "火", "水", "木", "金", "土"];

export function tokyoDateString(date = new Date()): string {
  const tokyo = new Date(date.getTime() + TOKYO_OFFSET_MS);
  const year = tokyo.getUTCFullYear();
  const month = String(tokyo.getUTCMonth() + 1).padStart(2, "0");
  const day = String(tokyo.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function yesterdayTokyo(date = new Date()): string {
  const [year, month, day] = tokyoDateString(date).split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day - 1));
  const y = utc.getUTCFullYear();
  const m = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const d = String(utc.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatWorkDate(isoDate: string): string {
  const [year, month, day] = isoDate.slice(0, 10).split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return `${month}/${day}(${DAYS[utc.getUTCDay()]})`;
}

export function formatHm(value: Date | null): string {
  if (!value) {
    return "";
  }
  const tokyo = new Date(value.getTime() + TOKYO_OFFSET_MS);
  const hour = String(tokyo.getUTCHours()).padStart(2, "0");
  const minute = String(tokyo.getUTCMinutes()).padStart(2, "0");
  return `${hour}:${minute}`;
}

export function truncate5(value: Date): Date {
  return new Date(Math.trunc(value.getTime() / FIVE_MS) * FIVE_MS);
}

export function tokyoHour(value: Date): number {
  return new Date(value.getTime() + TOKYO_OFFSET_MS).getUTCHours();
}

export function tokyoWallClock(value: Date, hour: number, minute: number): Date {
  const tokyo = new Date(value.getTime() + TOKYO_OFFSET_MS);
  const year = tokyo.getUTCFullYear();
  const month = String(tokyo.getUTCMonth() + 1).padStart(2, "0");
  const day = String(tokyo.getUTCDate()).padStart(2, "0");
  const hh = String(hour).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");
  return new Date(`${year}-${month}-${day}T${hh}:${mm}:00+09:00`);
}

export function parseTimeOnDate(workDate: string, hm: string): Date {
  const matched = hm.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!matched) {
    throw new Error(`invalid time: ${hm}`);
  }
  const hour = matched[1].padStart(2, "0");
  const minute = matched[2];
  return new Date(`${workDate}T${hour}:${minute}:00+09:00`);
}
