export const fmtDate = (d: string | Date) => new Date(d).toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
export const fmtDateFull = (d: string | Date) => new Date(d).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });

export function plural(n: number, one: string, few: string, many: string) {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}
