import { STARTANTEIL } from '../daten/muster';
import { TEILBEREICHE } from '../daten/uebungen';
import type { Beschwerde, EinstellungsWerte, Messwert, Uebung } from '../db/typen';
import { bmi } from './koerper';
import { gewichtsliste, naechsterIndex } from './gewichte';
import { SCHWELLEN } from './schwellen';

export interface Profil {
  geschlecht?: 'm' | 'w'; alter?: number; groesseCm?: number; gewichtKg?: number;
  erfahrung: Uebung['niveau']; beschwerden: Beschwerde[];
}
type Geraet = Pick<EinstellungsWerte, 'stangeKg' | 'kurzhantelSchrittKg'>;

/** Fehlt die Erfahrung, rechnet die App vorsichtig wie für den Anfang. */
export function profilAus(e: Partial<EinstellungsWerte>, messwerte: Messwert[], heute: string): Profil {
  const g = messwerte.filter((m) => m.art === 'gewicht' && m.wert).sort((a, b) => a.datum.localeCompare(b.datum)).at(-1)?.wert;
  return {
    erfahrung: e.erfahrung ?? 'anfang', beschwerden: e.beschwerden ?? [],
    ...(e.geschlecht ? { geschlecht: e.geschlecht } : {}), ...(e.geburtsjahr ? { alter: Number(heute.slice(0, 4)) - e.geburtsjahr } : {}),
    ...(e.groesseCm ? { groesseCm: e.groesseCm } : {}), ...(g ? { gewichtKg: g } : {}),
  };
}
export const bmiVon = (p: Profil) => (p.gewichtKg && p.groesseCm ? bmi(p.gewichtKg, p.groesseCm) : undefined);

/**
 * Einstiegsgewicht für die erste Einheit einer Übung. Bewusst vorsichtig und auf eine Stufe
 * gerundet, die es am Gerät gibt. Ohne Körpergewicht keine Schätzung.
 */
export function startgewicht(u: Uebung, p: Profil, bis: number, geraet: Geraet): number | undefined {
  const genau = genauesStartgewicht(u, p, bis);
  if (genau === undefined) return undefined;
  if (u.geraetetyp === 'langhantel') return geraet.stangeKg + 2.5 * Math.max(0, Math.floor((genau - geraet.stangeKg) / 2.5));
  const liste = gewichtsliste(u.geraetetyp, u.geraetetyp === 'kurzhantel' ? geraet.kurzhantelSchrittKg : (u.abstufungKg ?? 5));
  // Bei Hilfsgewicht ist mehr der leichtere Einstieg.
  return u.hilfsgewicht ? (liste.find((x) => x >= genau) ?? liste.at(-1)!) : liste[naechsterIndex(liste, genau)]!;
}
export function genauesStartgewicht(u: Uebung, p: Profil, bis: number): number | undefined {
  const anteil = STARTANTEIL[u.id], S = SCHWELLEN.startgewicht;
  if (!anteil || !p.gewichtKg) return undefined;
  // Körperfett macht nicht stärker: Ab einem gewissen BMI steigt das Startgewicht nicht weiter.
  const masse = p.groesseCm ? Math.min(p.gewichtKg, S.hoechsterBmi * (p.groesseCm / 100) ** 2) : p.gewichtKg;
  const unten = (TEILBEREICHE.beine.muskeln as readonly string[]).includes(u.muskelgruppen[0]!), frau = unten ? S.frauUnten : S.frauOben;
  const kraft = (p.geschlecht === 'w' ? frau : p.geschlecht === 'm' ? 1 : (1 + frau) / 2) * S.erfahrung[p.erfahrung] * (1 - Math.min(0.4, Math.max(0, (p.alter ?? 0) - S.alterAb) * S.jeJahr));
  if (u.hilfsgewicht) return Math.min(p.gewichtKg * 0.75, Math.max(0, p.gewichtKg - masse * (1 - anteil) * kraft));
  return masse * anteil * kraft * ((1 + 10 / 30) / (1 + bis / 30));
}
