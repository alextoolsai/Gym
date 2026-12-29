import type { Uebung } from '../db/typen';
import { SCHWELLEN } from './schwellen';

/** Dicke der Scheiben auf der gezeichneten Stange. Sie bestimmt auch, wie viele Platz haben. */
export const SCHEIBENDICKE: Record<number, number> = { 25: 14, 20: 13, 15: 12, 10: 10, 5: 8, 2.5: 7, 1.25: 6 };
export const SCHEIBENLUFT = 0.8;
const PLATZ = 84;
const summe = (a: number[]) => a.reduce((x, y) => x + y, 0);

export const scheibenVorrat = (mit25: boolean) => [25, 20, 15, 10, 5, 2.5, 1.25].filter((s) => mit25 || s !== 25);
export const passt = (scheiben: number[]) => scheiben.reduce((a, s) => a + SCHEIBENDICKE[s]! + SCHEIBENLUFT, 0) <= PLATZ;
export const stangenGewicht = (scheiben: number[], stangeKg: number) => stangeKg + 2 * summe(scheiben);

/** Scheiben je Seite, schwerste zuerst. Geht das Gewicht nicht auf, das nächstleichtere. */
export function zerlege(gewicht: number, stangeKg: number, vorrat: number[]): number[] {
  const scheiben: number[] = [];
  let rest = (gewicht - stangeKg) / 2;
  for (const s of vorrat) {
    while (rest >= s - 0.001 && passt([...scheiben, s])) { scheiben.push(s); rest -= s; }
  }
  return scheiben;
}

/** Alle Gewichte im Hantelrack oder am Gewichtsblock. */
export function gewichtsliste(art: Uebung['geraetetyp'], schrittKg: number): number[] {
  const max = art === 'kurzhantel' ? SCHWELLEN.schwersteKurzhantelKg : SCHWELLEN.schwersterBlockKg;
  return Array.from({ length: Math.floor(max / schrittKg) }, (_, i) => (i + 1) * schrittKg);
}
export const naechsterIndex = (liste: number[], gewicht: number) =>
  liste.reduce((b, x, i) => (Math.abs(x - gewicht) < Math.abs(liste[b]! - gewicht) ? i : b), 0);

/** Plus und Minus: springt immer auf die nächste Stufe des Geräts, auch von krummen Werten aus. */
export function naechsteStufe(gewicht: number, richtung: 1 | -1, geraet: { liste: number[] } | { stangeKg: number }): number {
  if ('stangeKg' in geraet) {
    const stufe = (gewicht - geraet.stangeKg) / 2.5;
    const n = richtung > 0 ? Math.floor(stufe + 0.001) + 1 : Math.ceil(stufe - 0.001) - 1;
    return geraet.stangeKg + Math.max(0, n) * 2.5;
  }
  const { liste } = geraet;
  return (richtung > 0 ? liste.find((x) => x > gewicht + 0.001) : liste.findLast((x) => x < gewicht - 0.001)) ?? gewicht;
}
