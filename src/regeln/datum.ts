/** Rechnet mit Kalendertagen (JJJJ-MM-TT), unabhängig von Uhrzeit und Sommerzeit. */
const alsDatum = (tag: string) => new Date(`${tag}T12:00:00Z`);

export function tagVon(d: Date): string {
  const zwei = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
}
export function plusTage(tag: string, n: number): string {
  const d = alsDatum(tag);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
/** 0 = Montag */
export const wochentag = (tag: string) => (alsDatum(tag).getUTCDay() + 6) % 7;
export const montagVon = (tag: string) => plusTage(tag, -wochentag(tag));
export const tageZwischen = (von: string, bis: string) => Math.round((alsDatum(bis).getTime() - alsDatum(von).getTime()) / 86_400_000);

export const TAGE = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'] as const;
export const tagName = (tag: string) => TAGE[wochentag(tag)]!;
export const tagKurz = (tag: string) => alsDatum(tag).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', timeZone: 'UTC' });
