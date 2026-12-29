import type { LaufVorgabe, Plan, Planeinheit, UebungsVorgabe } from '../db/typen';
import { plusTage } from '../regeln/datum';
import { SCHWELLEN } from '../regeln/schwellen';

const LOCKER = { paceVon: 395, paceBis: 425 };

/**
 * Ein lockerer Lauf pro Woche, damit sich Knie und Sehnen ans Laufen gewöhnen.
 * Kilometer je Woche, langsam steigend, in den leichteren Wochen weniger.
 */
export const LAUFTAG = 6;
export const LAUFPLAN: LaufVorgabe[] = [3, 3.5, 4, 3, 4.5, 5, 5.5, 4, 6, 6.5, 7, 5].map((km) => ({ typ: 'locker', km, ...LOCKER }));
export const LEICHTERE_WOCHEN = [4, 8, 12];

const v = (uebungId: string, saetze: number, von: number, bis = von): UebungsVorgabe => ({ uebungId, saetze, von, bis });
export const KRAFT: { tag: number; titel: string; optional: boolean; uebungen: UebungsVorgabe[] }[] = [
  { tag: 0, titel: 'Rücken und Haltung', optional: false, uebungen: [
    v('latzug', 3, 8, 12), v('rudern-brustgestuetzt', 3, 8, 12), v('face-pulls', 3, 12, 15), v('schraegbankdruecken-kurzhantel', 3, 8, 12), v('rueckenstrecker', 2, 12, 15)] },
  { tag: 1, titel: 'Beine schwer', optional: false, uebungen: [
    v('kniebeuge', 3, 6, 8), v('rumaenisches-kreuzheben', 3, 8, 10), v('beinpresse', 2, 10, 12), v('wadenheben', 3, 10, 15), v('unterarmstuetz', 3, 30, 45)] },
  { tag: 2, titel: 'Schultern, Arme, Rumpf', optional: true, uebungen: [
    v('klimmzug-unterstuetzt', 3, 6, 10), v('schulterdruecken', 3, 8, 12), v('bizeps-kabel', 2, 10, 15), v('trizeps-kabel', 2, 10, 15), v('seitstuetz', 3, 30)] },
  { tag: 4, titel: 'Ganzkörper', optional: false, uebungen: [
    v('bulgarian-split-squat', 2, 8, 10), v('hueftheben', 3, 8, 12), v('kabelrudern', 3, 8, 12), v('reverse-butterfly', 3, 12, 15), v('dead-bug', 3, 8)] },
];
export const BEINE_SCHWER = 'Beine schwer';

export const LAUFNAME = { locker: 'Lockerer Lauf', lang: 'Langer Lauf', tempo: 'Tempolauf', intervalle: 'Intervalle', test: 'Testlauf' } as const;

export const leichtereSaetze = (n: number) => Math.max(1, Math.round(n * SCHWELLEN.saetzeInLeichterenWochen));

/** Erzeugt den festen 12-Wochen-Plan. Einheiten vor `ab` entfallen. */
export function erzeugePlan(id: string, montag: string, ab: string): { plan: Plan; einheiten: Planeinheit[] } {
  const einheiten: Planeinheit[] = [];
  LAUFPLAN.forEach((lauf, i) => {
    const woche = i + 1, leichter = LEICHTERE_WOCHEN.includes(woche);
    const lege = (tag: number, rest: Pick<Planeinheit, 'typ' | 'titel' | 'uebungen' | 'optional'> & { lauf?: LaufVorgabe }) =>
      einheiten.push({ id: `${id}-w${woche}-t${tag}`, planId: id, woche, tag, datum: plusTage(montag, i * 7 + tag), leichter, ...rest });
    for (const k of KRAFT) {
      lege(k.tag, {
        typ: 'kraft', titel: k.titel, optional: k.optional,
        uebungen: k.uebungen.map((x) => (leichter ? { ...x, saetze: leichtereSaetze(x.saetze) } : { ...x })),
      });
    }
    lege(LAUFTAG, { typ: 'lauf', titel: LAUFNAME[lauf.typ], optional: false, uebungen: [], lauf });
  });
  return {
    plan: { id, zielIds: [], startdatum: montag, laufzeitWochen: LAUFPLAN.length, krafttage: KRAFT.map((k) => k.tag), lauftage: [LAUFTAG], leichtereWochen: LEICHTERE_WOCHEN },
    einheiten: einheiten.filter((e) => e.datum >= ab).sort((a, b) => a.datum.localeCompare(b.datum)),
  };
}

/** Ausgangswert aus dem Konzept: Halbmarathon in 6:00 Min./km. */
export const AUSGANGSLAUF = { km: 21.0975, sek: 7595 };
