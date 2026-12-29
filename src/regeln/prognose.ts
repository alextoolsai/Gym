import type { Plan, Uebung } from '../db/typen';
import { maximalkraft, type Sitzung } from './analyse';
import { plusTage, tageZwischen } from './datum';
import { SCHWELLEN } from './schwellen';
import { istKraft } from './uebungen';

export interface Messpunkt { datum: string; wert: number }
type Gewicht = (datum: string) => number | undefined;
const P = SCHWELLEN.prognose;
const schnitt = (w: number[]) => w.reduce((a, b) => a + b, 0) / w.length;

/**
 * Ein Wert je zählender Einheit, immer in derselben Größe: geschätzte Maximalkraft in kg,
 * Wiederholungen oder Sekunden. Nur so bleibt ein Ziel über Monate vergleichbar.
 */
export function messpunkte(liste: Sitzung[], u: Uebung, gewicht: Gewicht): Messpunkt[] {
  return liste.filter((x) => x.zaehlt).flatMap((x) => {
    if (u.messart !== 'gewicht') {
      const feld = u.messart, wert = Math.max(0, ...x.saetze.map((s) => s[feld] ?? 0));
      return wert > 0 ? [{ datum: x.datum, wert }] : [];
    }
    const koerper = u.hilfsgewicht ? gewicht(x.datum) : 0;
    if (koerper === undefined) return [];
    const alle = x.saetze.filter((s) => (s.wiederholungen ?? 0) > 0), kurz = alle.filter((s) => s.wiederholungen! <= SCHWELLEN.wiederholungenFuerMaximalkraft);
    const wert = Math.max(0, ...(kurz.length ? kurz : alle).map((s) => maximalkraft(u.hilfsgewicht ? koerper - (s.gewichtKg ?? 0) : (s.gewichtKg ?? 0), s.wiederholungen!)));
    return wert > 0 ? [{ datum: x.datum, wert }] : [];
  });
}

export type Linie =
  | { art: 'wenig'; einheiten: number; tage: number } | { art: 'alt' } | { art: 'flach' }
  /** Wert am letzten Trainingstag, Zuwachs je Tag und dessen Unsicherheit. */
  | { art: 'aufwaerts'; ab: string; wert: number; proTag: number; plusMinus: number };

/** Trendlinie der letzten 8 Wochen, frühestens nach 4 Wochen und 6 Einheiten. */
export function trendlinie(alle: Messpunkt[], heute: string): Linie {
  const letzter = alle.at(-1);
  if (letzter && alle.length >= P.einheiten && tageZwischen(letzter.datum, heute) > SCHWELLEN.trendGueltigTage) return { art: 'alt' };
  const z = letzter ? alle.filter((p) => tageZwischen(p.datum, heute) <= P.fensterTage) : [];
  const tage = z.length ? tageZwischen(z[0]!.datum, z.at(-1)!.datum) : 0;
  if (z.length < P.einheiten || tage < P.mindestTage) return { art: 'wenig', einheiten: z.length, tage };
  const x = z.map((p) => tageZwischen(z[0]!.datum, p.datum)), y = z.map((p) => p.wert), mx = schnitt(x), my = schnitt(y);
  const sxx = x.reduce((a, n) => a + (n - mx) ** 2, 0), proTag = x.reduce((a, n, i) => a + (n - mx) * (y[i]! - my), 0) / sxx;
  const rest = x.reduce((a, n, i) => a + (y[i]! - my - proTag * (n - mx)) ** 2, 0), streuung = Math.sqrt(rest / (z.length - 2) / sxx);
  // Schwankt der Zuwachs zu stark, ist er kein verlässlicher Aufwärtstrend.
  if (proTag * tage < (SCHWELLEN.gleichProzent / 100) * my || streuung > proTag * P.hoechsteUnsicherheit) return { art: 'flach' };
  return { art: 'aufwaerts', ab: z.at(-1)!.datum, wert: my + proTag * (tage - mx), proTag, plusMinus: Math.max(streuung, proTag * P.mindestUnsicherheit) };
}

export type Zielprognose = Exclude<Linie, { art: 'aufwaerts' }> | { art: 'erreicht' } | { art: 'weit' } | { art: 'spanne'; von: string; bis: string };
export function zielprognose(alle: Messpunkt[], ziel: number, heute: string): Zielprognose {
  if (alle.some((p) => p.wert >= ziel)) return { art: 'erreicht' };
  const l = trendlinie(alle, heute);
  if (l.art !== 'aufwaerts') return l;
  const am = (proTag: number) => { const d = plusTage(l.ab, Math.min(9999, Math.ceil(Math.max(0, ziel - l.wert) / proTag))); return d < heute ? heute : d; };
  const von = am(l.proTag + l.plusMinus), bis = am(l.proTag - l.plusMinus);
  return tageZwischen(heute, von) > P.horizontTage ? { art: 'weit' } : { art: 'spanne', von, bis };
}

/** „Mitte April bis Anfang Mai“ */
export function spanneText(von: string, bis: string, heute: string): string {
  const teil = (d: string) => {
    const tag = Number(d.slice(8)), monat = new Date(`${d}T12:00:00Z`).toLocaleDateString('de-DE', { month: 'long', timeZone: 'UTC' });
    return `${tag <= 10 ? 'Anfang' : tag <= 20 ? 'Mitte' : 'Ende'} ${monat}${d.slice(0, 4) === heute.slice(0, 4) ? '' : ` ${d.slice(0, 4)}`}`;
  };
  const a = teil(von), b = teil(bis);
  return a === b ? a : `${a} bis ${b}`;
}
export function prognoseText(p: Zielprognose, heute: string): string {
  switch (p.art) {
    case 'erreicht': return 'Ziel erreicht';
    case 'spanne': return `Voraussichtlich ${spanneText(p.von, p.bis, heute)}`;
    case 'weit': return 'Mehr als ein halbes Jahr entfernt. Dafür wäre ein Datum geraten.';
    case 'alt': return 'Kein Datum: zuletzt vor mehr als sechs Wochen trainiert.';
    case 'flach': return 'Kein Datum: Es fehlt ein klarer Aufwärtstrend.';
    case 'wenig': return `Prognose ab ${P.einheiten} Einheiten über 4 Wochen. Bisher ${p.einheiten === 1 ? '1 Einheit' : `${p.einheiten} Einheiten`}${p.tage >= 7 ? ` in ${Math.round(p.tage / 7) === 1 ? '1 Woche' : `${Math.round(p.tage / 7)} Wochen`}` : ''}.`;
  }
}

/* ---------- Startwert, Prognose und Ergebnis eines Plans ---------- */
export const planEnde = (p: Pick<Plan, 'startdatum' | 'laufzeitWochen'>) => plusTage(p.startdatum, p.laufzeitWochen * 7 - 1);
/** Der Plan, der an einem Tag gilt. Vor dem ersten gilt schon der erste. */
export function planAm(plaene: Plan[], tag: string): Plan | undefined {
  const s = [...plaene].sort((a, b) => a.startdatum.localeCompare(b.startdatum));
  return s.filter((p) => p.startdatum <= tag).at(-1) ?? s[0];
}

export interface Planzeile { uebung: Uebung; einheiten: number; start: number; jetzt?: number; /** Erwartung für das Planende, zum frühesten möglichen Zeitpunkt berechnet. */ prognose?: { von: number; bis: number; am: string } }
export function planstand(plan: Plan, sitzungen: ReadonlyMap<string, Sitzung[]>, uebungen: ReadonlyMap<string, Uebung>, gewicht: Gewicht): Planzeile[] {
  const n = SCHWELLEN.einheitenJeVergleich, ende = planEnde(plan);
  return [...sitzungen].flatMap(([id, liste]) => {
    const u = uebungen.get(id);
    if (!u || !istKraft(u)) return [];
    const punkte = messpunkte(liste.filter((x) => x.datum >= plan.startdatum && x.datum <= ende), u, gewicht);
    if (punkte.length < n) return [];
    const zeile: Planzeile = { uebung: u, einheiten: punkte.length, start: schnitt(punkte.slice(0, n).map((p) => p.wert)) };
    if (punkte.length >= 2 * n) zeile.jetzt = schnitt(punkte.slice(-n).map((p) => p.wert));
    // Nur mit dem damaligen Wissen gerechnet, sonst wäre es am Ende keine Prognose mehr.
    for (let k = P.einheiten; k <= punkte.length; k++) {
      const am = punkte[k - 1]!.datum, l = trendlinie(punkte.slice(0, k), am);
      if (l.art !== 'aufwaerts') continue;
      const tage = tageZwischen(am, ende);
      zeile.prognose = { von: l.wert + tage * (l.proTag - l.plusMinus), bis: l.wert + tage * (l.proTag + l.plusMinus), am };
      break;
    }
    return [zeile];
  }).sort((a, b) => b.einheiten - a.einheiten || a.uebung.name.localeCompare(b.uebung.name, 'de'));
}
