export type Taste = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | ',' | 'weg';

/** Zahl mit höchstens drei Stellen vor und zwei nach dem Komma. */
export function tippeZahl(text: string, t: Taste): string {
  if (t === 'weg') return text.slice(0, -1);
  if (t === ',') return text.includes(',') ? text : `${text || '0'},`;
  const [ganz = '', nach] = text.split(',');
  if (nach !== undefined ? nach.length >= 2 : ganz.length >= 3) return text;
  return text === '0' ? t : text + t;
}
export const liesZahl = (text: string) => parseFloat(text.replace(',', '.')) || 0;

/** Zeit wird wie an der Mikrowelle von rechts gefüllt: 5 5 3 0 → 55:30. */
export function tippeZeit(ziffern: string, t: Taste): string {
  if (t === 'weg') return ziffern.slice(0, -1);
  if (t === ',' || ziffern.length >= 6 || (!ziffern && t === '0')) return ziffern;
  return ziffern + t;
}
export function zeigeZeit(ziffern: string): string {
  const z = ziffern.padStart(4, '0'), kurz = `${z.slice(-4, -2)}:${z.slice(-2)}`;
  return z.length > 4 ? `${z.slice(0, -4)}:${kurz}` : kurz;
}
export function liesZeit(ziffern: string): number {
  const z = ziffern.padStart(6, '0');
  return Number(z.slice(0, 2)) * 3600 + Number(z.slice(2, 4)) * 60 + Number(z.slice(4));
}
export function alsZiffern(sek: number): string {
  const s = Math.round(sek), zwei = (n: number) => String(n).padStart(2, '0');
  return `${zwei(Math.floor(s / 3600))}${zwei(Math.floor(s / 60) % 60)}${zwei(s % 60)}`.replace(/^0+/, '');
}
