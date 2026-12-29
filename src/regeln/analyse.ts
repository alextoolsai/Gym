import type { Messwert, Satz, Uebung, Workout } from '../db/typen';
import { montagVon, plusTage, tageZwischen } from './datum';
import { SCHWELLEN } from './schwellen';
import { istKraft } from './uebungen';

export type Urteil = 'besser' | 'stabil' | 'schlechter';
export interface Trend { urteil: Urteil; prozent: number }
/** Alle Sätze einer Übung aus einem Workout. */
export interface Sitzung { workoutId: string; datum: string; saetze: Satz[]; /** Leichtere Wochen und Unterwegs zählen nicht für den Trend. */ zaehlt: boolean }
type Gewicht = (datum: string) => number | undefined;

/** Auf eine Nachkommastelle gerundet, damit genau 5 % auch als 5 % gelten. */
export const urteilAus = (genau: number, g: { besser: number; schlechter: number }): Urteil => {
  const prozent = Math.round(genau * 10) / 10;
  return prozent >= g.besser ? 'besser' : prozent <= g.schlechter ? 'schlechter' : 'stabil';
};
const schnitt = (w: number[]) => w.reduce((a, b) => a + b, 0) / w.length;

/** Körpergewicht an einem Tag: letzter Eintrag davor, sonst der erste danach. */
export function gewichtsverlauf(messwerte: Messwert[]): Gewicht {
  const g = messwerte.filter((m) => m.art === 'gewicht' && m.wert).sort((a, b) => a.datum.localeCompare(b.datum));
  return (datum) => (g.filter((m) => m.datum <= datum).at(-1) ?? g[0])?.wert;
}

/** Sitzungen je Übung aus abgeschlossenen Workouts, älteste zuerst. */
export function sitzungen(workouts: Workout[], saetze: Satz[]): Map<string, Sitzung[]> {
  const jeWorkout = new Map<string, Satz[]>(), aus = new Map<string, Sitzung[]>();
  for (const s of saetze) jeWorkout.set(s.workoutId, [...(jeWorkout.get(s.workoutId) ?? []), s]);
  for (const w of workouts.filter((x) => x.status === 'abgeschlossen').sort((a, b) => a.begonnenAm.localeCompare(b.begonnenAm))) {
    const jeUebung = new Map<string, Satz[]>();
    for (const s of jeWorkout.get(w.id) ?? []) jeUebung.set(s.uebungId, [...(jeUebung.get(s.uebungId) ?? []), s]);
    for (const [id, liste] of jeUebung) {
      aus.set(id, [...(aus.get(id) ?? []), { workoutId: w.id, datum: w.datum, saetze: liste.sort((a, b) => a.nummer - b.nummer), zaehlt: !w.leichtereWoche && !w.unterwegs }]);
    }
  }
  return aus;
}

export const maximalkraft = (kg: number, wiederholungen: number) => kg * (1 + wiederholungen / 30);
export type Methode = 'maximalkraft' | 'gleichesGewicht' | 'vergleichswert' | 'wiederholungen' | 'sekunden';

/** Bei Hilfsgewicht bewegst du dein Körpergewicht minus Hilfe. */
const last = (s: Satz, u: Uebung, datum: string, gewicht: Gewicht) => {
  if (!u.hilfsgewicht) return s.gewichtKg ?? 0;
  const k = gewicht(datum);
  return k === undefined ? 0 : k - (s.gewichtKg ?? 0);
};

/**
 * Ein Wert je Sitzung, alle nach derselben Methode, damit sie vergleichbar sind.
 * Reihenfolge laut Konzept: geschätzte Maximalkraft, dann Wiederholungen bei gleichem Gewicht.
 * Ändert sich das Gewicht bei hohen Wiederholungen, zählt beides zusammen.
 */
export function werte(liste: Sitzung[], u: Uebung, gewicht: Gewicht): { methode: Methode; werte: number[] } | undefined {
  if (!liste.length) return undefined;
  if (u.messart !== 'gewicht') {
    const feld = u.messart, w = liste.map((x) => Math.max(...x.saetze.map((s) => s[feld] ?? 0)));
    return w.every((n) => n > 0) ? { methode: feld, werte: w } : undefined;
  }
  const beste = (hoechstens: number) => liste.map((x) => Math.max(0, ...x.saetze
    .filter((s) => (s.wiederholungen ?? 0) > 0 && s.wiederholungen! <= hoechstens)
    .map((s) => maximalkraft(last(s, u, x.datum, gewicht), s.wiederholungen!))));
  const kraft = beste(SCHWELLEN.wiederholungenFuerMaximalkraft);
  if (kraft.every((n) => n > 0)) return { methode: 'maximalkraft', werte: kraft };
  const gemeinsam = [...new Set(liste[0]!.saetze.map((s) => s.gewichtKg ?? 0))].filter((kg) => liste.every((x) => x.saetze.some((s) => (s.gewichtKg ?? 0) === kg)));
  if (gemeinsam.length) {
    const kg = u.hilfsgewicht ? Math.min(...gemeinsam) : Math.max(...gemeinsam);
    const w = liste.map((x) => Math.max(...x.saetze.filter((s) => (s.gewichtKg ?? 0) === kg).map((s) => s.wiederholungen ?? 0)));
    if (w.every((n) => n > 0)) return { methode: 'gleichesGewicht', werte: w };
  }
  const alle = beste(Infinity);
  return alle.every((n) => n > 0) ? { methode: 'vergleichswert', werte: alle } : undefined;
}

export type Lage = { trend: Trend; einheiten: number } | { trend?: undefined; einheiten: number; grund: 'wenig' | 'alt' | 'koerpergewicht' };

/** Letzte drei Einheiten gegen die drei davor. Ohne genug Daten kein Urteil. */
export function uebungsTrend(liste: Sitzung[], u: Uebung, gewicht: Gewicht, heute: string): Lage {
  const n = SCHWELLEN.einheitenJeVergleich, z = liste.filter((x) => x.zaehlt), einheiten = Math.min(z.length, 2 * n);
  if (z.length < 2 * n || !istKraft(u)) return { einheiten, grund: 'wenig' };
  if (tageZwischen(z.at(-1)!.datum, heute) > SCHWELLEN.trendGueltigTage) return { einheiten, grund: 'alt' };
  const w = werte(z.slice(-2 * n), u, gewicht);
  if (!w) return { einheiten, grund: u.hilfsgewicht ? 'koerpergewicht' : 'wenig' };
  const prozent = (schnitt(w.werte.slice(n)) / schnitt(w.werte.slice(0, n)) - 1) * 100;
  return { einheiten, trend: { prozent, urteil: urteilAus(prozent, SCHWELLEN.krafttrendProzent) } };
}

export interface UebungsLage { uebung: Uebung; lage: Lage }
export interface Bereichsurteil { trend?: Trend; /** Übung mit der größten Veränderung in Richtung des Urteils. */ treiber?: { name: string; prozent: number }; /** Einheiten der am weitesten fortgeschrittenen Übung. */ einheiten: number; mitTrend: number }

export function bereichsurteil(liste: UebungsLage[], mindestens = 1): Bereichsurteil {
  const mit = liste.flatMap(({ uebung, lage }) => (lage.trend ? [{ name: uebung.name, prozent: lage.trend.prozent }] : []));
  const stand = { einheiten: Math.max(0, ...liste.map((x) => x.lage.einheiten)), mitTrend: mit.length };
  if (!mit.length || mit.length < mindestens) return stand;
  const g = SCHWELLEN.hoechsterBeitragProzent;
  const prozent = schnitt(mit.map((x) => Math.min(g, Math.max(-g, x.prozent)))), urteil = urteilAus(prozent, SCHWELLEN.krafttrendProzent);
  const sortiert = mit.sort((a, b) => b.prozent - a.prozent);
  return { ...stand, trend: { prozent, urteil }, ...(urteil === 'stabil' ? {} : { treiber: urteil === 'besser' ? sortiert[0]! : sortiert.at(-1)! }) };
}

/** Sätze je Muskel in einem Zeitraum (beide Tage eingeschlossen). Mitarbeitende Muskeln zählen halb. */
export function saetzeJeMuskel(alle: ReadonlyMap<string, Sitzung[]>, uebungen: ReadonlyMap<string, Uebung>, von: string, bis: string): Map<string, number> {
  const aus = new Map<string, number>();
  for (const [id, liste] of alle) {
    const anzahl = liste.filter((x) => x.datum >= von && x.datum <= bis).reduce((a, x) => a + x.saetze.length, 0);
    const u = uebungen.get(id);
    if (anzahl && u && istKraft(u)) u.muskelgruppen.forEach((m, i) => aus.set(m, (aus.get(m) ?? 0) + anzahl * (i ? SCHWELLEN.anteilNebenmuskel : 1)));
  }
  return aus;
}
/** Montage der letzten Wochen, die laufende zuletzt. */
export const letzteWochen = (heute: string, anzahl: number) => Array.from({ length: anzahl }, (_, i) => plusTage(montagVon(heute), (i - anzahl + 1) * 7));

/** Vergleich mit dem letzten Mal. Ohne vergleichbare Werte kein Urteil. */
export function vergleicheMitLetztem(neu: Sitzung, alt: Sitzung, u: Uebung, gewicht: Gewicht): Urteil | undefined {
  const w = istKraft(u) ? werte([alt, neu], u, gewicht) : undefined;
  if (!w) return undefined;
  const prozent = (w.werte[1]! / w.werte[0]! - 1) * 100;
  return Math.abs(prozent) <= SCHWELLEN.gleichProzent ? 'stabil' : prozent > 0 ? 'besser' : 'schlechter';
}
/** Bester Satz: mehr Last, dann mehr Wiederholungen oder Sekunden. */
export function besterSatz(saetze: Satz[], u: Uebung): Satz | undefined {
  const vor = (u.hilfsgewicht ? -1 : 1);
  return [...saetze].sort((a, b) => vor * ((b.gewichtKg ?? 0) - (a.gewichtKg ?? 0)) || (b.wiederholungen ?? b.sekunden ?? 0) - (a.wiederholungen ?? a.sekunden ?? 0))[0];
}
