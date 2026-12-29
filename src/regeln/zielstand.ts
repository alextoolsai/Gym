import type { Lauf, Planwunsch, Uebung } from '../db/typen';
import type { Bereichsurteil } from './analyse';
import { saetzeJeMuskel, letzteWochen, type Sitzung } from './analyse';
import { bewegung, laufUrteil } from './ausdauer';
import { plusTage, tageZwischen } from './datum';
import { mindestsaetze } from './planer';
import type { Planzeile } from './prognose';
import { SCHWELLEN } from './schwellen';
import { zahl } from './text';

export interface Zielstand { titel: string; jetzt?: number; start: number; ziel: number; /** Soll für heute bei gleichmäßigem Fortschritt. */ soll?: number; anteil: number; text: string; stand: 'offen' | 'imPlan' | 'zurueck' | 'erreicht' }

/** Fortschritt zum messbaren Ziel des Plans. Vor 14 Tagen oder ohne Messwerte gibt es kein Urteil. */
export function zielstand(a: { wunsch: Planwunsch; start: string; ende: string; heute: string; zeilen: Planzeile[]; messwerte: { art: string; datum: string; wert?: number }[]; laeufe: Lauf[] }): Zielstand | undefined {
  const z = a.wunsch.ziel;
  if (!z) return undefined;
  const tage = Math.max(1, tageZwischen(a.start, a.ende)), vorbei = Math.min(1, Math.max(0, tageZwischen(a.start, a.heute) / tage));
  const drin = <T extends { datum: string }>(l: T[]) => l.filter((x) => x.datum >= a.start && x.datum <= a.ende);
  let jetzt: number | undefined, titel: string, warte: string;
  if (z.art === 'kraft') {
    const mit = a.zeilen.filter((x) => x.jetzt !== undefined).slice(0, 8);
    titel = `${zahl(z.wert)} % mehr Kraft`;
    warte = `Ein Stand kommt, sobald ${SCHWELLEN.uebungenFuerGesamturteil} Übungen je sechs Einheiten im Plan haben. Bisher ${mit.length}.`;
    if (mit.length >= SCHWELLEN.uebungenFuerGesamturteil) jetzt = mit.reduce((s, x) => s + (x.jetzt! / x.start - 1) * 100, 0) / mit.length;
  } else if (z.art === 'gewicht') {
    titel = `Von ${zahl(z.start)} auf ${zahl(z.wert)} kg`;
    warte = 'Trag dein Gewicht einmal pro Woche ein, dann siehst du hier deinen Stand.';
    const w = drin(a.messwerte.filter((m) => m.art === 'gewicht' && m.wert)).sort((x, y) => x.datum.localeCompare(y.datum)).slice(-3);
    if (w.length >= 2) jetzt = w.reduce((s, m) => s + m.wert!, 0) / w.length;
  } else {
    titel = `${zahl(z.wert)} km am Stück`;
    warte = 'Nach deinem ersten Lauf in diesem Plan steht hier deine längste Strecke.';
    const l = drin(a.laeufe);
    if (l.length) jetzt = Math.max(...l.map((x) => x.distanzKm));
  }
  const strecke = z.wert - z.start;
  if (jetzt === undefined) return { titel, start: z.start, ziel: z.wert, anteil: 0, text: warte, stand: 'offen' };
  const anteil = Math.min(1, Math.max(0, (jetzt - z.start) / strecke)), soll = z.start + strecke * vorbei, einheit = z.art === 'kraft' ? '%' : z.art === 'gewicht' ? 'kg' : 'km';
  const wert = (n: number) => `${z.art === 'kraft' && n > 0 ? '+' : ''}${zahl(Math.round(n * 10) / 10)} ${einheit}`.replace('-', '−'), basis = { titel, jetzt, start: z.start, ziel: z.wert, soll, anteil };
  if (anteil >= 0.995) return { ...basis, anteil: 1, text: `Geschafft: ${wert(jetzt)}.`, stand: 'erreicht' };
  if (tageZwischen(a.start, a.heute) < SCHWELLEN.zielFruehestensTage) return { ...basis, text: `Jetzt ${wert(jetzt)}. Ob das im Zeitplan liegt, zeigt sich nach zwei Wochen.`, stand: 'offen' };
  const gut = anteil >= vorbei * SCHWELLEN.imPlanAnteil;
  return { ...basis, text: `Jetzt ${wert(jetzt)}, für heute wären ${wert(soll)} nötig.`, stand: gut ? 'imPlan' : 'zurueck' };
}

export interface Pruefpunkt { name: string; wert: string; stand: 'gut' | 'wenig' | 'offen'; text: string }
interface Lage {
  wunsch: Planwunsch; erfahrung: Uebung['niveau']; start: string; heute: string; ganz: Bereichsurteil; uebungen: ReadonlyMap<string, Uebung>; sitzungen: ReadonlyMap<string, Sitzung[]>;
  laeufe: Lauf[]; messwerte: { art: string; datum: string; wert?: number }[]; bewegt: ReturnType<typeof bewegung>;
}
/** Woran sich das übergeordnete Ziel im Alltag entscheidet. Je Ziel andere Punkte. */
export function pruefpunkte(a: Lage): Pruefpunkt[] {
  const { wunsch: w, heute } = a, letzte = letzteWochen(heute, 5).slice(0, 4).filter((mo) => mo >= a.start), aus: Pruefpunkt[] = [];
  const je = letzte.map((mo) => saetzeJeMuskel(a.sitzungen, a.uebungen, mo, plusTage(mo, 6)));
  const schnitt = (m: string) => je.reduce((s, x) => s + (x.get(m) ?? 0), 0) / Math.max(1, je.length), genug = je.length > 0;
  const saetze = () => {
    const min = mindestsaetze(w.haupt, a.erfahrung), gross = ['Oberschenkel vorne', 'Beinrückseite', 'Gesäß', 'Latissimus', 'Oberer Rücken', 'Brust', 'Schultern'], wenig = gross.filter((m) => schnitt(m) < min);
    aus.push({ name: 'Umfang', wert: genug ? `${gross.length - wenig.length} von ${gross.length}` : 'offen', stand: !genug ? 'offen' : wenig.length > 1 ? 'wenig' : 'gut', text: !genug ? 'Wird nach der ersten vollen Planwoche bewertet.' : wenig.length ? `Unter ${zahl(min)} Sätzen pro Woche: ${wenig.join(', ')}.` : `Alle großen Muskeln bekommen mindestens ${zahl(min)} Sätze pro Woche.` });
  };
  const kraft = (stabilReicht: boolean) => {
    const t = a.ganz.trend;
    aus.push({ name: 'Kraft', wert: t ? { besser: 'steigt', stabil: 'stabil', schlechter: 'sinkt' }[t.urteil] : 'offen', stand: !t ? 'offen' : t.urteil === 'besser' || (stabilReicht && t.urteil === 'stabil') ? 'gut' : 'wenig',
      text: !t ? 'Ein Urteil gibt es ab sechs Einheiten bei drei Übungen.' : stabilReicht && t.urteil !== 'schlechter' ? 'Du hältst deine Kraft. Damit bleiben auch die Muskeln.' : t.urteil === 'besser' ? 'Du steigerst dich über die letzten Einheiten.' : t.urteil === 'stabil' ? 'Seit den letzten Einheiten kein Zuwachs.' : 'Schwächer als in den Einheiten davor. Prüf Schlaf, Essen und Pausen.' });
  };
  const gewicht = (richtung: -1 | 1) => {
    const g = a.messwerte.filter((m) => m.art === 'gewicht' && m.wert && m.datum >= plusTage(heute, -35)).sort((x, y) => x.datum.localeCompare(y.datum)), von = g[0], bis = g.at(-1), tage = von && bis ? tageZwischen(von.datum, bis.datum) : 0;
    if (!von || !bis || tage < SCHWELLEN.zielFruehestensTage) { aus.push({ name: 'Körpergewicht', wert: 'offen', stand: 'offen', text: 'Braucht zwei Einträge mit mindestens zwei Wochen Abstand.' }); return; }
    const p = ((bis.wert! / von.wert! - 1) * 100) / (tage / 7), zuSchnell = richtung < 0 ? p < -SCHWELLEN.tempo.abnehmenHoechstens : p > 0.5, richtig = richtung < 0 ? p <= -0.1 : p >= 0.05;
    aus.push({ name: 'Körpergewicht', wert: `${p > 0 ? '+' : p < 0 ? '−' : ''}${zahl(Math.abs(p), 1)} % je Woche`, stand: richtig && !zuSchnell ? 'gut' : 'wenig',
      text: zuSchnell ? (richtung < 0 ? 'Zu schnell. Bei mehr als 1 % pro Woche gehen auch Muskeln verloren. Iss etwas mehr.' : 'Schneller, als Muskeln wachsen. Ein Teil davon ist Fett.') : richtig ? 'Gutes Tempo.' : richtung < 0 ? 'Noch kein Rückgang. Den macht vor allem das Essen, nicht das Training.' : 'Kein Zuwachs. Für mehr Muskeln brauchst du meist etwas mehr Essen.' });
  };
  // In der ersten Planwoche fehlen noch Tage. Erreichtes zählt, Fehlendes wird nicht bemängelt.
  const frisch = tageZwischen(a.start, heute) < 7, stufe = (ok: boolean) => (ok ? 'gut' : frisch ? 'offen' : 'wenig') as Pruefpunkt['stand'];
  const bewegt = () => { const ziel = SCHWELLEN.whoLaufMinuten; aus.push({ name: 'Ausdauer in 7 Tagen', wert: `${zahl(a.bewegt.laufMinuten)} Min.`, stand: stufe(a.bewegt.laufMinuten >= ziel), text: `Ziel nach WHO sind ${ziel} anstrengende Minuten, langsame Bewegung zählt halb.` }); };
  switch (w.haupt) {
    case 'muskelaufbau': saetze(); kraft(false); if (w.ziel?.art === 'gewicht') gewicht(1); break;
    case 'kraft': kraft(false); saetze(); break;
    case 'definition': kraft(true); if (!w.ziel || w.ziel.art === 'gewicht') gewicht(-1); bewegt(); break;
    case 'fitness': kraft(false); bewegt(); aus.push({ name: 'Krafttage in 7 Tagen', wert: `${a.bewegt.krafttage}`, stand: stufe(a.bewegt.krafttage >= SCHWELLEN.whoKrafttage), text: 'Die WHO empfiehlt mindestens zwei.' }); break;
    case 'ausdauer': {
      const l = laufUrteil(a.laeufe, heute), km = letzteWochen(heute, 5).slice(0, 4).map((mo) => a.laeufe.filter((x) => x.datum >= mo && x.datum <= plusTage(mo, 6)).reduce((s, x) => s + x.distanzKm, 0));
      if (w.ausdauerart === 'laufen') aus.push({ name: 'Kilometer', wert: `${zahl(km.at(-1)!, 1)} km`, stand: !km.slice(0, 3).some(Boolean) ? 'offen' : km.at(-1)! >= km[2]! * 0.7 ? 'gut' : 'wenig', text: `Letzte volle Woche. Davor ${km.slice(0, 3).map((n) => zahl(n, 1)).join(', ')} km.` });
      if (l) aus.push({ name: 'Tempo', wert: { besser: 'schneller', stabil: 'stabil', schlechter: 'langsamer' }[l.urteil], stand: l.urteil === 'schlechter' ? 'wenig' : 'gut', text: 'Verglichen mit deinem vorigen Lauf dieser Art.' });
      bewegt(); break;
    }
    case 'haltung': {
      const ziehen = schnitt('Latissimus') + schnitt('Oberer Rücken') + schnitt('Hintere Schulter'), druecken = schnitt('Brust') + schnitt('Schultern');
      aus.push({ name: 'Ziehen zu Drücken', wert: genug && druecken ? `${zahl(ziehen / druecken, 1)} zu 1` : 'offen', stand: !genug ? 'offen' : ziehen >= druecken * 1.2 ? 'gut' : 'wenig', text: !genug ? 'Wird nach der ersten vollen Planwoche bewertet.' : ziehen >= druecken * 1.2 ? 'Der Rücken bekommt mehr als Brust und Schultern. So soll es sein.' : 'Für einen geraden Rücken sollte der Rücken deutlich mehr bekommen als Brust und Schultern.' });
      kraft(false); break;
    }
  }
  return aus;
}
