import { BEINE_SCHWER, KRAFT } from '../daten/plan';
import { STARTUEBUNGEN } from '../daten/uebungen';
import type { Planeinheit, Uebung, UebungsVorgabe } from '../db/typen';
import { plusTage } from './datum';
import { SCHWELLEN } from './schwellen';

/** Kennung, an der dieselbe Einheit in allen Wochen erkannt wird. */
export const vorlageVon = (e: Pick<Planeinheit, 'vorlage' | 'typ' | 'titel'>) => e.vorlage ?? (e.typ === 'lauf' ? 'lauf' : e.titel);

const BEINMUSKELN = ['Oberschenkel vorne', 'Beinrückseite', 'Gesäß'];
const hauptmuskel = new Map(STARTUEBUNGEN.map((u) => [u.id, u.muskelgruppen[0]!]));
/** Zählt nach Inhalt, damit die Regel auch für umbenannte und eigene Einheiten gilt. */
export function schwereBeine(e: Pick<Planeinheit, 'vorlage' | 'typ' | 'titel' | 'uebungen' | 'leichter'>): boolean {
  const saetze = e.uebungen.reduce((a, v) => a + (BEINMUSKELN.includes(hauptmuskel.get(v.uebungId) ?? '') ? v.saetze : 0), 0);
  return saetze >= SCHWELLEN.saetzeSchwereBeine || (e.leichter && vorlageVon(e) === BEINE_SCHWER && saetze > 0);
}

/** Sätze und Bereich aus dem Plan, sonst ein üblicher Startwert. */
export function standardVorgabe(u: Pick<Uebung, 'id' | 'messart'>): UebungsVorgabe {
  const bekannt = KRAFT.flatMap((k) => k.uebungen).find((v) => v.uebungId === u.id);
  return bekannt ? { ...bekannt } : { uebungId: u.id, saetze: 3, ...(u.messart === 'sekunden' ? { von: 30, bis: 45 } : { von: 8, bis: 12 }) };
}

export const GRENZEN = { saetze: [1, 10], wiederholungen: [1, 50], sekunden: [5, 300], km: [1, 42.5] } as const;
export type Feld = 'saetze' | 'von' | 'bis';
/** Ändert einen Wert um einen Schritt. „von“ und „bis“ schieben sich gegenseitig mit. */
export function aendereVorgabe(v: UebungsVorgabe, feld: Feld, richtung: 1 | -1, messart: Uebung['messart']): UebungsVorgabe {
  const zeit = messart === 'sekunden', [min, max] = feld === 'saetze' ? GRENZEN.saetze : zeit ? GRENZEN.sekunden : GRENZEN.wiederholungen;
  const wert = Math.min(max, Math.max(min, v[feld] + richtung * (feld !== 'saetze' && zeit ? 5 : 1)));
  if (feld === 'von') return { ...v, von: wert, bis: Math.max(v.bis, wert) };
  if (feld === 'bis') return { ...v, bis: wert, von: Math.min(v.von, wert) };
  return { ...v, saetze: wert };
}

/** Warnt, wenn schwere Beine und ein Lauf an aufeinanderfolgenden Tagen liegen. */
export function beinHinweis(e: Pick<Planeinheit, 'vorlage' | 'typ' | 'titel' | 'uebungen' | 'leichter' | 'datum'>, andere: Planeinheit[]): string | undefined {
  const morgen = andere.filter((x) => !x.ausfall && x.datum === plusTage(e.datum, 1)), gestern = andere.filter((x) => !x.ausfall && x.datum === plusTage(e.datum, -1));
  if (e.typ === 'kraft' && schwereBeine(e) && morgen.some((x) => x.lauf)) return 'Am nächsten Tag steht ein Lauf im Plan. Für deine Knie ist ein Tag Abstand besser.';
  if (e.typ === 'lauf' && gestern.some(schwereBeine)) return 'Am Tag davor stehen schwere Beine im Plan. Für deine Knie ist ein Tag Abstand besser.';
  return undefined;
}
