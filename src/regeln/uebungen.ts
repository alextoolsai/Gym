import { ANDERE_NAMEN, ohneGeraete } from '../daten/katalog';
import { GRUPPEN } from '../daten/uebungen';
import type { Uebung, UebungsVorgabe } from '../db/typen';
import { standardVorgabe } from './planung';

/** Nur Kraftübungen zählen als Muskelsätze und bekommen einen Trend. */
export const istKraft = (u: Pick<Uebung, 'art'>) => u.art === 'kraft' || u.art === 'koerpergewicht';

export const ARTEN = { kraft: 'Mit Gewicht', koerpergewicht: 'Eigenes Gewicht', dehnen: 'Dehnen', mobilitaet: 'Mobilität', ausdauer: 'Ausdauer' } as const satisfies Record<Uebung['art'], string>;
export const NIVEAUS = { anfang: 'Anfang', mittel: 'Mittel', fortgeschritten: 'Fortgeschritten' } as const satisfies Record<Uebung['niveau'], string>;
export const GERAETE = ['Ohne Geräte', 'Langhantel', 'Kurzhanteln', 'Kabelzug', 'Maschine', 'Klimmzugstange', 'Kettlebell', 'Widerstandsband', 'Ausdauergerät'] as const;
export type Geraet = (typeof GERAETE)[number];
const SAMMEL: Record<string, Geraet> = { Rucksack: 'Ohne Geräte', Klimmzugmaschine: 'Maschine', 'Bank für Rückenstrecker': 'Maschine', 'Dip-Barren': 'Maschine', Gewichtsblock: 'Maschine' };
export const geraetVon = (u: Pick<Uebung, 'equipment'>): string => SAMMEL[u.equipment[0]!] ?? u.equipment[0]!;

export const BEWEGLICH = 'Dehnen und Mobilität', AUSDAUER = 'Ausdauer';
export const ABSCHNITTE = [...GRUPPEN.map(([name]) => name), BEWEGLICH, AUSDAUER];
export const abschnittVon = (u: Pick<Uebung, 'art' | 'muskelgruppen'>): string =>
  u.art === 'ausdauer' ? AUSDAUER : !istKraft(u) ? BEWEGLICH : GRUPPEN.find(([, m]) => m.includes(u.muskelgruppen[0]!))![0];

export interface Filter { suche: string; muskel?: string; geraet?: Geraet; art?: Uebung['art']; niveau?: Uebung['niveau'] }
/** „Rücken“, „ruecken“ und „rucken“ finden dasselbe. */
const schlicht = (s: string) => s.toLowerCase().replace(/ä|ae/g, 'a').replace(/ö|oe/g, 'o').replace(/ü|ue/g, 'u').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, ' ');

/** Passende Übungen. Zuerst die, deren Hauptmuskel gesucht ist, dann nach Name. */
export function filtere(alle: Uebung[], f: Filter): Uebung[] {
  const worte = schlicht(f.suche).trim().split(' ').filter(Boolean);
  return alle.filter((u) => {
    if (f.muskel && !u.muskelgruppen.includes(f.muskel)) return false;
    if ((f.geraet && geraetVon(u) !== f.geraet) || (f.art && u.art !== f.art) || (f.niveau && u.niveau !== f.niveau)) return false;
    const text = worte.length ? schlicht(`${u.name} ${u.muskelgruppen.join(' ')} ${u.equipment.join(' ')} ${ANDERE_NAMEN[u.id] ?? ''}`) : '';
    return worte.every((w) => text.includes(w));
  }).sort((a, b) => (f.muskel ? Number(b.muskelgruppen[0] === f.muskel) - Number(a.muskelgruppen[0] === f.muskel) : 0) || a.name.localeCompare(b.name, 'de'));
}

/**
 * Tauscht jede Übung gegen eine ohne Geräte. Keine kommt doppelt vor: Ist die Alternative
 * schon dabei, springt eine andere für denselben Muskel ein, sonst eine aus demselben Bereich.
 */
export function fuerUnterwegs(vorgaben: UebungsVorgabe[], alle: ReadonlyMap<string, Uebung>): UebungsVorgabe[] {
  const belegt = new Set(vorgaben.filter((v) => { const u = alle.get(v.uebungId); return !!u && ohneGeraete(u); }).map((v) => v.uebungId));
  return vorgaben.map((v) => {
    const u = alle.get(v.uebungId);
    if (!u || ohneGeraete(u)) return v;
    const frei = (x: Uebung | undefined): x is Uebung => !!x && ohneGeraete(x) && !belegt.has(x.id);
    const passend = [...alle.values()].filter((x) => frei(x) && istKraft(x) === istKraft(u) && abschnittVon(x) === abschnittVon(u));
    const erste = u.alternativeUnterwegsId ? alle.get(u.alternativeUnterwegsId) : undefined;
    const neu = frei(erste) ? erste : (passend.find((x) => x.muskelgruppen[0] === u.muskelgruppen[0]) ?? passend.find((x) => x.muskelgruppen.includes(u.muskelgruppen[0]!)) ?? passend[0]);
    if (!neu) return v;
    belegt.add(neu.id);
    // Aus 1 × 20 Minuten Rad werden unterwegs mehrere kurze Runden.
    return u.art === 'ausdauer' ? standardVorgabe(neu) : { ...standardVorgabe(neu), saetze: v.saetze };
  });
}
