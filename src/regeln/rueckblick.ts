import type { AusfallGrund, Lauf, Planeinheit, Uebung, Workout } from '../db/typen';
import { urteilAus, type Sitzung, type Urteil } from './analyse';
import { montagVon, plusTage } from './datum';
import { messpunkte } from './prognose';
import { SCHWELLEN } from './schwellen';
import { statusVon } from './treue';
import { istKraft } from './uebungen';

export type Zeitraum = 'woche' | 'monat';
const monatsende = (d: string) => { const [j, m] = d.split('-').map(Number) as [number, number]; return `${d.slice(0, 7)}-${String(new Date(Date.UTC(j, m, 0)).getUTCDate()).padStart(2, '0')}`; };
/** Erster und letzter Tag. `zurueck` 0 ist der laufende Zeitraum, 1 der letzte volle. */
export function grenzen(art: Zeitraum, heute: string, zurueck: number): { von: string; bis: string } {
  if (art === 'woche') { const von = plusTage(montagVon(heute), -7 * zurueck); return { von, bis: plusTage(von, 6) }; }
  const [j, m] = heute.split('-').map(Number) as [number, number], d = new Date(Date.UTC(j, m - 1 - zurueck, 1)).toISOString().slice(0, 10);
  return { von: d, bis: monatsende(d) };
}

export interface Veraenderung { uebung: Uebung; prozent: number; urteil: Urteil }
export interface Rueckblick {
  von: string; bis: string; laeuft: boolean;
  faellig: number; erledigt: number; trainings: number; laeufe: number;
  minuten: number; saetze: number; km: number;
  rekorde: { uebung: Uebung; wert: number; vorher: number }[];
  besser: Veraenderung[]; schwaecher: Veraenderung[]; verglichen: number;
  ausfaelle: { grund: AusfallGrund; anzahl: number }[]; ungeklaert: number;
  gewicht?: { start: number; ende: number };
}
export interface Quelle {
  workouts: Workout[]; laeufe: Lauf[]; sitzungen: ReadonlyMap<string, Sitzung[]>; uebungen: ReadonlyMap<string, Uebung>;
  gewicht: (d: string) => number | undefined; messwerte: { art: string; datum: string; wert?: number }[];
  einheiten: Planeinheit[]; erledigt: ReadonlySet<string>;
}

export function rueckblick(q: Quelle, { von, bis }: { von: string; bis: string }, heute: string): Rueckblick {
  const drin = (d: string) => d >= von && d <= bis, n = SCHWELLEN.rueckblickVergleich;
  const workouts = q.workouts.filter((w) => w.status === 'abgeschlossen' && drin(w.datum)), laeufe = q.laeufe.filter((l) => drin(l.datum));
  const pflicht = q.einheiten.filter((e) => !e.optional && drin(e.datum)).map((e) => ({ e, s: statusVon(e, q.erledigt, heute) }));
  const faellig = pflicht.filter((x) => x.s !== 'offen' && x.s !== 'entschuldigt');
  const gruende = new Map<AusfallGrund, number>();
  for (const { e, s } of pflicht) if (e.ausfall && (s === 'verpasst' || s === 'entschuldigt')) gruende.set(e.ausfall.grund, (gruende.get(e.ausfall.grund) ?? 0) + 1);
  const dauerMin = (w: Workout) => (w.beendetAm ? Math.min(240, Math.max(0, (Date.parse(w.beendetAm) - Date.parse(w.begonnenAm)) / 60000)) : 0);

  const rekorde: Rueckblick['rekorde'] = [], aenderungen: Veraenderung[] = [];
  let saetze = 0;
  for (const [id, liste] of q.sitzungen) {
    const u = q.uebungen.get(id);
    if (!u || !istKraft(u)) continue;
    saetze += liste.filter((x) => drin(x.datum)).reduce((a, x) => a + x.saetze.length, 0);
    const p = messpunkte(liste, u, q.gewicht), jetzt = p.filter((x) => drin(x.datum)), davor = p.filter((x) => x.datum < von);
    if (!jetzt.length || !davor.length) continue;
    const beste = Math.max(...jetzt.map((x) => x.wert)), alt = Math.max(...davor.map((x) => x.wert));
    if (beste > alt * (1 + SCHWELLEN.gleichProzent / 100)) rekorde.push({ uebung: u, wert: beste, vorher: alt });
    // Ein Vergleich braucht genug Einheiten davor, sonst ist es Zufall.
    if (davor.length < n) continue;
    const schnitt = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
    const prozent = (schnitt(jetzt.map((x) => x.wert)) / schnitt(davor.slice(-n).map((x) => x.wert)) - 1) * 100;
    aenderungen.push({ uebung: u, prozent, urteil: urteilAus(prozent, SCHWELLEN.krafttrendProzent) });
  }
  const wiegen = q.messwerte.filter((m) => m.art === 'gewicht' && m.wert && m.datum <= bis).sort((a, b) => a.datum.localeCompare(b.datum));
  const inZeit = wiegen.filter((m) => m.datum >= von), start = wiegen.filter((m) => m.datum < von).at(-1) ?? (inZeit.length > 1 ? inZeit[0] : undefined);
  return {
    von, bis, laeuft: bis >= heute, faellig: faellig.length, erledigt: faellig.filter((x) => x.s === 'erledigt').length, trainings: workouts.length, laeufe: laeufe.length,
    minuten: Math.round(workouts.reduce((a, w) => a + dauerMin(w), 0) + laeufe.reduce((a, l) => a + l.dauerSek / 60, 0)), saetze, km: laeufe.reduce((a, l) => a + l.distanzKm, 0),
    rekorde: rekorde.sort((a, b) => b.wert / b.vorher - a.wert / a.vorher),
    besser: aenderungen.filter((x) => x.urteil === 'besser').sort((a, b) => b.prozent - a.prozent), schwaecher: aenderungen.filter((x) => x.urteil === 'schlechter').sort((a, b) => a.prozent - b.prozent), verglichen: aenderungen.length,
    ausfaelle: [...gruende].map(([grund, anzahl]) => ({ grund, anzahl })).sort((a, b) => b.anzahl - a.anzahl), ungeklaert: pflicht.filter((x) => x.s === 'ungeklaert').length,
    ...(start?.wert && inZeit.length ? { gewicht: { start: start.wert, ende: inZeit.at(-1)!.wert! } } : {}),
  };
}

export const hatInhalt = (r: Rueckblick) => r.trainings + r.laeufe + r.faellig + r.ausfaelle.length > 0;
/** Ein Satz, der die Zeit zusammenfasst. */
export function fazit(r: Rueckblick): string {
  if (!r.trainings && !r.laeufe) return r.laeuft ? 'Noch nichts eingetragen' : 'Kein Training';
  if (r.rekorde.length) return r.rekorde.length === 1 ? '1 neuer Bestwert' : `${r.rekorde.length} neue Bestwerte`;
  if (r.verglichen && r.besser.length > r.schwaecher.length) return 'Du bist stärker geworden';
  if (r.verglichen && r.schwaecher.length > r.besser.length) return 'Etwas schwächer als zuvor';
  if (r.faellig > 0 && r.erledigt === r.faellig) return 'Alles geschafft';
  return r.faellig ? `${r.erledigt} von ${r.faellig} geschafft` : `${r.trainings + r.laeufe} ${r.trainings + r.laeufe === 1 ? 'Einheit' : 'Einheiten'} trainiert`;
}
/** Höchstens eine Empfehlung, und nur wenn die Daten sie hergeben. */
export function naechsterSchritt(r: Rueckblick): string | undefined {
  const verpasst = r.faellig - r.erledigt, haeufig = r.ausfaelle.find((a) => a.grund === 'zeit' || a.grund === 'beruflich');
  if (r.laeuft) return undefined;
  if (r.faellig >= 2 && verpasst / r.faellig >= 0.5) return haeufig ? 'Die Zeit war knapp. Verkürze im Trainingsplan die Einheiten oder nimm einen Trainingstag weniger. Drei geschaffte Einheiten bringen mehr als fünf geplante.' : 'Weniger als die Hälfte geschafft. Plane kleiner, dafür verlässlich.';
  const s = r.schwaecher[0];
  if (s) return `${s.uebung.name} lässt nach. Bleib beim nächsten Mal beim Gewicht und schlaf dich vorher aus. Hält das an, tausche die Übung.`;
  if (r.verglichen && r.besser.length) return 'Weiter so. Erhöhe das Gewicht, sobald du bei allen Sätzen die obere Zahl schaffst.';
  return undefined;
}
