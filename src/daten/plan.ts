import type { LaufVorgabe, Plan, Planeinheit, UebungsVorgabe } from '../db/typen';
import { plusTage } from '../regeln/datum';
import { SCHWELLEN } from '../regeln/schwellen';

const LOCKER = { paceVon: 395, paceBis: 425 };
const TEMPO = { paceVon: 345, paceBis: 345 };
const SCHNELL = { paceVon: 330, paceBis: 330 };
const locker = (km: number): LaufVorgabe => ({ typ: 'locker', km, ...LOCKER });
const lang = (km: number): LaufVorgabe => ({ typ: 'lang', km, ...LOCKER });
const tempo = (anzahl: number, km: number): LaufVorgabe => ({ typ: 'tempo', km: anzahl * km, anzahl, ...TEMPO });
const intervalle = (anzahl: number): LaufVorgabe => ({ typ: 'intervalle', km: anzahl, anzahl, ...SCHNELL });
const test = (km: number): LaufVorgabe => ({ typ: 'test', km });

/** Laufplan aus dem Konzept: je Woche [Donnerstag, Sonntag]. */
export const LAUFPLAN: [LaufVorgabe, LaufVorgabe][] = [
  [intervalle(4), lang(10)],
  [tempo(3, 2), lang(12)],
  [intervalle(5), lang(14)],
  [locker(6), lang(10)],
  [tempo(2, 3), lang(14)],
  [intervalle(6), lang(15)],
  [tempo(4, 2), lang(16)],
  [test(5), lang(10)],
  [tempo(2, 4), lang(17)],
  [{ typ: 'tempo', km: 6, anzahl: 1, paceVon: 350, paceBis: 350 }, lang(18)],
  [intervalle(4), lang(12)],
  [locker(4), test(21.1)],
];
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
const laufTitel = (l: LaufVorgabe) => (l.typ !== 'test' ? LAUFNAME[l.typ] : l.km > 20 ? 'Halbmarathon-Test' : '5-km-Test');

export const leichtereSaetze = (n: number) => Math.max(1, Math.round(n * SCHWELLEN.saetzeInLeichterenWochen));

/** Erzeugt den festen 12-Wochen-Plan. Einheiten vor `ab` entfallen. */
export function erzeugePlan(id: string, montag: string, ab: string): { plan: Plan; einheiten: Planeinheit[] } {
  const einheiten: Planeinheit[] = [];
  LAUFPLAN.forEach((laeufe, i) => {
    const woche = i + 1, leichter = LEICHTERE_WOCHEN.includes(woche);
    const lege = (tag: number, rest: Pick<Planeinheit, 'typ' | 'titel' | 'uebungen' | 'optional'> & { lauf?: LaufVorgabe }) =>
      einheiten.push({ id: `${id}-w${woche}-t${tag}`, planId: id, woche, tag, datum: plusTage(montag, i * 7 + tag), leichter, ...rest });
    for (const k of KRAFT) {
      // In der Testwoche entfällt das schwere Beintraining.
      if (woche === LAUFPLAN.length && k.titel === BEINE_SCHWER) continue;
      lege(k.tag, {
        typ: 'kraft', titel: k.titel, optional: k.optional,
        uebungen: k.uebungen.map((x) => (leichter ? { ...x, saetze: leichtereSaetze(x.saetze) } : { ...x })),
      });
    }
    ([3, 6] as const).forEach((tag, j) => { const lauf = laeufe[j]!; lege(tag, { typ: 'lauf', titel: laufTitel(lauf), optional: false, uebungen: [], lauf }); });
  });
  return {
    plan: { id, zielIds: [], startdatum: montag, laufzeitWochen: LAUFPLAN.length, krafttage: KRAFT.map((k) => k.tag), lauftage: [3, 6], leichtereWochen: LEICHTERE_WOCHEN },
    einheiten: einheiten.filter((e) => e.datum >= ab).sort((a, b) => a.datum.localeCompare(b.datum)),
  };
}
