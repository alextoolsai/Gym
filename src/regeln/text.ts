export const zahl = (n: number, stellen = 2) => n.toLocaleString('de-DE', { maximumFractionDigits: stellen });
/** Kurze Zeiten in Sekunden, ab zwei Minuten als „10:00 Min.“ */
export const zeitText = (sek: number) => (sek < 120 ? `${sek} Sek.` : `${dauer(sek)} Min.`);
/** 7595 → „2:06:35“, 330 → „5:30“ */
export function dauer(sek: number): string {
  const s = Math.round(sek), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, zwei = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${zwei(m)}:${zwei(s % 60)}` : `${m}:${zwei(s % 60)}`;
}
