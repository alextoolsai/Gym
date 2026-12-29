import { expect, it } from 'vitest';
import type { AusfallGrund, Planeinheit } from '../db/typen';
import { folgeText, treue, ungeklaerte } from './treue';

const e = (id: string, woche: number, datum: string, grund?: AusfallGrund, optional = false): Planeinheit => ({
  id, planId: 'p', woche, tag: 0, typ: 'kraft', titel: id, uebungen: [], datum, optional, leichter: false,
  ...(grund ? { ausfall: { grund, eingetragenAm: '' } } : {}),
});
const lage = (einheiten: Planeinheit[], fertig: string[], heute = '2027-01-20') => ({ einheiten, erledigt: new Set(fertig), heute });

it('zählt Krankheit nicht gegen die Quote, andere Gründe schon', () => {
  const l = lage([e('a', 1, '2027-01-04'), e('b', 1, '2027-01-05'), e('c', 1, '2027-01-06', 'krank'), e('d', 1, '2027-01-07', 'lust'), e('f', 1, '2027-01-08'), e('x', 1, '2027-01-06', undefined, true)], ['a', 'b', 'f']);
  const t = treue(l);
  expect(t).toMatchObject({ erledigt: 3, gezaehlt: 4, prozent: 75, wochenInFolge: 0 });
  expect(t.gruende).toEqual([{ grund: 'krank', anzahl: 1 }, { grund: 'lust', anzahl: 1 }]);
  expect(t.verlauf).toHaveLength(5);
});
it('zeigt bei zu wenigen Einheiten keine Prozentzahl', () => {
  expect(treue(lage([e('a', 1, '2027-01-04')], ['a'])).prozent).toBeUndefined();
  expect(treue(lage([], []))).toMatchObject({ erledigt: 0, gezaehlt: 0, wochenInFolge: 0 });
});
it('fragt nur nach vergangenen Pflichteinheiten ohne Grund', () => {
  const l = lage([e('alt', 1, '2027-01-19'), e('heute', 1, '2027-01-20'), e('frei', 1, '2027-01-18', undefined, true), e('grund', 1, '2027-01-18', 'zeit'), e('fertig', 1, '2027-01-17')], ['fertig']);
  expect(ungeklaerte(l).map((x) => x.id)).toEqual(['alt']);
});
it('zählt volle Wochen in Folge, Krankheitswochen unterbrechen nicht', () => {
  const w = [e('a', 1, '2027-01-01', 'zeit'), e('b', 2, '2027-01-05'), e('c', 3, '2027-01-12', 'krank'), e('d', 4, '2027-01-18'), e('f', 5, '2027-01-19'), e('g', 5, '2027-01-22')];
  expect(treue(lage(w, ['b', 'd', 'f'])).wochenInFolge).toBe(2);
});
it('nennt die Folge vor dem Eintragen, auch für künftige Tage', () => {
  const alle = ['a', 'b', 'c', 'd'].map((x, i) => e(x, 1, `2027-01-1${i}`)), neu = e('n', 1, '2027-01-25');
  const l = lage([...alle, neu], ['a', 'b', 'c', 'd']);
  expect(folgeText(l, [neu], 'beruflich')).toBe('Deine Trainingstreue sinkt damit von 100 auf 80 %.');
  expect(folgeText(l, [neu], 'krank')).toContain('zählt nicht gegen');
  expect(folgeText(lage([neu], []), [neu], 'zeit')).toBe('Zählt als verpasst: 0 von 1 Einheiten geschafft.');
});
