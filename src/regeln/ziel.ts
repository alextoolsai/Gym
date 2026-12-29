import type { Planwunsch, Zielvorgabe } from '../db/typen';
import { bmi } from './koerper';
import { laufAufbau, laufKm } from './planer';
import type { Profil } from './profil';
import { SCHWELLEN } from './schwellen';

const T = SCHWELLEN.tempo;
export const STRECKEN = [5, 10, 15, 21.1];
/** Welche messbaren Ziele zum übergeordneten Ziel passen. Das erste ist der Vorschlag. */
export function zielarten(w: Planwunsch, p: Profil): Zielvorgabe['art'][] {
  const laufen = w.ausdauerart === 'laufen' && w.ausdauertage.length > 0, gewicht = !!p.gewichtKg;
  if (w.haupt === 'ausdauer') return [...(laufen ? ['strecke' as const] : []), 'kraft'];
  if (w.haupt === 'definition') return [...(gewicht ? ['gewicht' as const] : []), 'kraft'];
  if (w.haupt === 'muskelaufbau') return ['kraft', ...(gewicht ? ['gewicht' as const] : [])];
  return ['kraft', ...(laufen && w.haupt === 'fitness' ? ['strecke' as const] : [])];
}

const aelter = (p: Profil) => ((p.alter ?? 0) >= T.aelterAb ? T.aelterAnteil : 1);
/** Prozent pro Woche, die bei regelmäßigem Training realistisch sind. */
const rate = (art: 'kraft' | 'zunehmen', p: Profil) => T[art][p.erfahrung] * aelter(p);
/** Einstiegs- und Zielwoche brauchen Luft, deshalb zählen die ersten zwei Wochen nicht für Kraft. */
const KRAFTANLAUF = 2;

export function wochenFuer(z: Zielvorgabe, w: Planwunsch, p: Profil): number | undefined {
  if (z.art === 'kraft') return Math.ceil(z.wert / rate('kraft', p)) + KRAFTANLAUF;
  if (z.art === 'gewicht') {
    const prozent = Math.abs(z.wert / z.start - 1) * 100;
    return Math.max(1, Math.ceil(prozent / (z.wert < z.start ? T.abnehmen : rate('zunehmen', p)) - 0.001));
  }
  // Strecke: so lange simulieren, bis der längste Lauf weit genug für den Zieltag ist.
  const aufbau = laufAufbau({ ...w, ziel: z }, p), noetig = z.wert <= w.startKm ? 0 : z.wert * (z.wert > 10 ? SCHWELLEN.laufplan.zielAnteil : 0.9);
  const reihe = laufKm(103, w.startKm, aufbau), i = reihe.findIndex((km) => km >= noetig);
  return i < 0 ? undefined : i + 2;
}

export type Einschaetzung = { art: 'realistisch' | 'ehrgeizig' | 'schnell'; wochen: number } | { art: 'gesperrt' | 'unerreichbar'; text: string };
export function schaetzeEin(z: Zielvorgabe, wochen: number, w: Planwunsch, p: Profil): Einschaetzung {
  if (z.art === 'gewicht' && p.groesseCm && z.wert < z.start && bmi(z.wert, p.groesseCm) < SCHWELLEN.abnehmenBmi.grenze) {
    return { art: 'gesperrt', text: 'Das wäre Untergewicht. Dafür baut die App keinen Plan.' };
  }
  const noetig = wochenFuer(z, w, p);
  if (noetig === undefined) return { art: 'unerreichbar', text: 'Mit so wenig Laufaufbau ist die Strecke nicht sicher erreichbar. Wähle eine kürzere.' };
  const zuViel = noetig / wochen;
  return { art: zuViel <= 1 ? 'realistisch' : zuViel <= T.ehrgeizig ? 'ehrgeizig' : 'schnell', wochen: noetig };
}
export const schrittVon = (z: Zielvorgabe) => (z.art === 'kraft' ? 1 : 0.5);

/** Was in dieser Zeit realistisch drin ist. */
export function vorschlagsziel(art: Zielvorgabe['art'], wochen: number, w: Planwunsch, p: Profil): Zielvorgabe | undefined {
  if (art === 'kraft') return { art, start: 0, wert: Math.max(1, Math.floor((wochen - KRAFTANLAUF) * rate('kraft', p))) };
  if (art === 'gewicht') {
    if (!p.gewichtKg) return undefined;
    const b = p.groesseCm ? bmi(p.gewichtKg, p.groesseCm) : 22, ab = w.haupt === 'definition';
    if (ab && b < SCHWELLEN.abnehmenBmi.vorschlag) return undefined;
    const prozent = ab ? -Math.min(10, wochen * T.abnehmen) : wochen * rate('zunehmen', p), g = p.gewichtKg * (1 + prozent / 100);
    const grenze = ab && p.groesseCm ? SCHWELLEN.abnehmenBmi.vorschlag * (p.groesseCm / 100) ** 2 : 0;
    const wert = (ab ? Math.ceil : Math.floor)(Math.max(g, grenze) * 2) / 2;
    return wert === p.gewichtKg ? undefined : { art, start: p.gewichtKg, wert };
  }
  const moeglich = STRECKEN.filter((km) => km > w.startKm && (wochenFuer({ art, start: w.startKm, wert: km }, w, p) ?? 999) <= wochen).at(-1);
  const naechste = moeglich ?? STRECKEN.find((km) => km > w.startKm);
  return naechste === undefined ? undefined : { art, start: w.startKm, wert: naechste };
}
