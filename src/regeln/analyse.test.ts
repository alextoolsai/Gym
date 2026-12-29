import { describe, expect, it } from 'vitest';
import { STARTUEBUNGEN } from '../daten/uebungen';
import type { Lauf, LaufTyp, Satz, Workout } from '../db/typen';
import { bereichsurteil, besterSatz, gewichtsverlauf, letzteWochen, maximalkraft, saetzeJeMuskel, sitzungen, uebungsTrend, vergleicheMitLetztem, werte, type Sitzung } from './analyse';
import { besteVo2, bewegung, laufUrteil, vo2Einstufung, vo2max } from './ausdauer';
import { plusTage } from './datum';
import { bauchStufe, bmi, bmiStufe, liesWert } from './koerper';

const u = (id: string) => STARTUEBUNGEN.find((x) => x.id === id)!;
type Kurz = [kg: number | undefined, wdh?: number, sek?: number];
const satz = ([gewichtKg, wiederholungen, sekunden]: Kurz, i = 0): Satz => ({
  id: `${i}`, workoutId: 'w', uebungId: 'x', nummer: i + 1, gespeichertAm: '',
  ...(gewichtKg === undefined ? {} : { gewichtKg }), ...(wiederholungen === undefined ? {} : { wiederholungen }), ...(sekunden === undefined ? {} : { sekunden }),
});
const START = '2027-01-05', HEUTE = '2027-02-10';
const reihe = (...s: Kurz[][]): Sitzung[] => s.map((x, i) => ({ workoutId: `w${i}`, datum: plusTage(START, i * 7), saetze: x.map(satz), zaehlt: true }));
const ohne = () => undefined;
const trend = (id: string, l: Sitzung[], g: (d: string) => number | undefined = ohne) => uebungsTrend(l, u(id), g, HEUTE);
const kg = (...w: number[]) => reihe(...w.map((x): Kurz[] => [[x, 8]]));

describe('Trend je Übung', () => {
  it('erkennt steigend, stabil und fallend', () => {
    expect(trend('kniebeuge', kg(60, 60, 60, 62.5, 62.5, 65)).trend).toMatchObject({ urteil: 'besser' });
    expect(trend('kniebeuge', kg(60, 60, 60, 60, 60, 62.5)).trend).toMatchObject({ urteil: 'stabil' });
    expect(trend('kniebeuge', kg(60, 60, 60, 58, 58, 58)).trend!.urteil).toBe('stabil');
    expect(trend('kniebeuge', kg(60, 60, 60, 57, 57, 57)).trend!.urteil).toBe('schlechter');
    expect(trend('kniebeuge', kg(50, 50, 50, 51, 51, 51)).trend!.urteil).toBe('besser');
  });
  it('urteilt nicht bei zu wenigen, leichteren oder alten Einheiten', () => {
    expect(trend('kniebeuge', kg(60, 60, 60, 65, 65))).toEqual({ einheiten: 5, grund: 'wenig' });
    const l = kg(60, 60, 60, 30, 62.5, 62.5, 65);
    l[3]!.zaehlt = false;
    expect(uebungsTrend(l, u('kniebeuge'), ohne, '2027-02-17').trend!.urteil).toBe('besser');
    expect(uebungsTrend(kg(60, 60, 60, 65, 65, 65), u('kniebeuge'), ohne, '2027-04-30')).toEqual({ einheiten: 6, grund: 'alt' });
    expect(trend('kniebeuge', [])).toEqual({ einheiten: 0, grund: 'wenig' });
  });
  it('nutzt die Maximalkraft nur bis 12 Wiederholungen', () => {
    expect(maximalkraft(60, 10)).toBeCloseTo(80);
    expect(werte(reihe([[50, 20], [60, 10]]), u('beinpresse'), ohne)).toEqual({ methode: 'maximalkraft', werte: [80] });
  });
  it('zählt bei hohen Wiederholungen das gleiche Gewicht, sonst beides zusammen', () => {
    expect(werte(reihe([[15, 13]], [[15, 15], [12.5, 20]]), u('face-pulls'), ohne)).toEqual({ methode: 'gleichesGewicht', werte: [13, 15] });
    const w = werte(reihe([[15, 15]], [[17.5, 13]]), u('face-pulls'), ohne)!;
    expect(w.methode).toBe('vergleichswert');
    expect(w.werte[1]).toBeGreaterThan(w.werte[0]!);
  });
  it('vergleicht Sekunden und Wiederholungen ohne Gewicht', () => {
    expect(trend('unterarmstuetz', reihe(...[30, 30, 30, 35, 35, 35].map((s): Kurz[] => [[undefined, undefined, s]]))).trend!.prozent).toBeCloseTo(16.67, 1);
    expect(trend('rueckenstrecker', reihe(...[12, 12, 12, 12, 12, 12].map((n): Kurz[] => [[undefined, n]]))).trend!.urteil).toBe('stabil');
  });
  it('rechnet Hilfsgewicht gegen das Körpergewicht', () => {
    const l = reihe(...[40, 40, 40, 35, 35, 30].map((k): Kurz[] => [[k, 8]]));
    expect(trend('klimmzug-unterstuetzt', l)).toEqual({ einheiten: 6, grund: 'koerpergewicht' });
    expect(trend('klimmzug-unterstuetzt', l, () => 80).trend!.urteil).toBe('besser');
    const g = gewichtsverlauf([{ id: 'a', art: 'gewicht', datum: '2027-01-10', wert: 82 }, { id: 'b', art: 'gewicht', datum: '2027-01-20', wert: 80 }]);
    expect([g('2027-01-01'), g('2027-01-15'), g('2027-02-01')]).toEqual([82, 82, 80]);
  });
});

describe('Bereiche und Umfang', () => {
  const lage = (id: string, prozent?: number) => ({ uebung: u(id), lage: prozent === undefined ? { einheiten: 4, grund: 'wenig' as const } : { einheiten: 6, trend: { prozent, urteil: 'stabil' as const } } });
  it('mittelt die Übungen und nennt den Treiber', () => {
    expect(bereichsurteil([lage('kniebeuge', 6), lage('beinpresse', 2), lage('wadenheben')])).toEqual({ einheiten: 6, mitTrend: 2, trend: { prozent: 4, urteil: 'besser' }, treiber: { name: 'Kniebeuge', prozent: 6 } });
    expect(bereichsurteil([lage('kniebeuge', -8), lage('beinpresse', -4)]).treiber).toEqual({ name: 'Kniebeuge', prozent: -8 });
    expect(bereichsurteil([lage('kniebeuge', 1)]).treiber).toBeUndefined();
  });
  it('begrenzt Ausreißer und verlangt für den ganzen Körper mehrere Übungen', () => {
    expect(bereichsurteil([lage('unterarmstuetz', 60), lage('dead-bug', -5)]).trend!.prozent).toBe(5);
    expect(bereichsurteil([lage('kniebeuge', 6), lage('beinpresse', 6)], 3)).toEqual({ einheiten: 6, mitTrend: 2 });
    expect(bereichsurteil([])).toEqual({ einheiten: 0, mitTrend: 0 });
  });
  it('zählt Sätze je Muskel, Nebenmuskeln halb und nur Abgeschlossenes', () => {
    const w = (id: string, datum: string, rest: Partial<Workout> = {}): Workout => ({ id, datum, begonnenAm: datum, status: 'abgeschlossen', unterwegs: false, leichtereWoche: false, titel: '', uebungen: [], position: 0, ...rest });
    const s = (workoutId: string, uebungId: string, nummer: number): Satz => ({ ...satz([60, 8]), id: `${workoutId}${uebungId}${nummer}`, workoutId, uebungId, nummer });
    const alle = sitzungen([w('b', '2027-01-12', { leichtereWoche: true }), w('a', '2027-01-05'), w('c', '2027-01-13', { status: 'laufend' })],
      [s('a', 'kniebeuge', 2), s('a', 'kniebeuge', 1), s('b', 'kniebeuge', 1), s('b', 'hueftheben', 1), s('c', 'kniebeuge', 1)]);
    expect(alle.get('kniebeuge')!.map((x) => [x.datum, x.saetze.map((y) => y.nummer), x.zaehlt])).toEqual([['2027-01-05', [1, 2], true], ['2027-01-12', [1], false]]);
    const m = new Map(STARTUEBUNGEN.map((x) => [x.id, x]));
    expect(Object.fromEntries(saetzeJeMuskel(alle, m, '2027-01-12', '2027-01-18'))).toEqual({ 'Oberschenkel vorne': 1, 'Gesäß': 1.5, 'Beinrückseite': 0.5 });
    expect(letzteWochen('2027-01-13', 2)).toEqual(['2027-01-04', '2027-01-11']);
  });
  it('vergleicht mit dem letzten Mal', () => {
    const v = (id: string, a: Kurz[], b: Kurz[]) => { const [alt, neu] = reihe(a, b); return vergleicheMitLetztem(neu!, alt!, u(id), ohne); };
    expect(v('kniebeuge', [[60, 8]], [[62.5, 7]])).toBe('besser');
    expect(v('kniebeuge', [[60, 8]], [[60, 8]])).toBe('stabil');
    expect(v('kniebeuge', [[60, 8]], [[60, 6]])).toBe('schlechter');
    expect(v('klimmzug-unterstuetzt', [[40, 8]], [[40, 9]])).toBe('besser');
    expect(v('klimmzug-unterstuetzt', [[40, 8]], [[35, 6]])).toBeUndefined();
    expect(besterSatz([[40, 8], [35, 6]].map((x, i) => satz(x as Kurz, i)), u('klimmzug-unterstuetzt'))!.gewichtKg).toBe(35);
  });
});

describe('Ausdauer', () => {
  const l = (datum: string, typ: LaufTyp, distanzKm: number, pace: number): Lauf => ({ id: datum + typ, datum, typ, distanzKm, dauerSek: distanzKm * pace, paceSekProKm: pace, test: typ === 'test' });
  it('schätzt die VO₂max und ordnet sie nach Alter ein', () => {
    expect(vo2max(10, 2400)).toBeCloseTo(51.9, 1);
    expect(vo2max(21.0975, 7595)).toBeCloseTo(34.2, 1);
    expect(vo2Einstufung(45.4, 25, 'm')!.stufe).toBe(2);
    expect(vo2Einstufung(41.6, 29, 'm')!.stufe).toBe(0);
    expect(vo2Einstufung(37, 79, 'w')!.stufe).toBe(4);
    expect([vo2Einstufung(40, 19, 'm'), vo2Einstufung(40, 80, 'm')]).toEqual([undefined, undefined]);
  });
  it('nimmt dafür nie lockere oder alte Läufe', () => {
    expect(besteVo2([l('2027-02-01', 'locker', 5, 400), l('2026-10-01', 'test', 5, 300), l('2027-02-02', 'test', 1, 240)], HEUTE)).toBeUndefined();
    expect(besteVo2([l('2027-02-01', 'tempo', 5, 340), l('2027-02-02', 'test', 5, 330)], HEUTE)!.lauf.typ).toBe('test');
  });
  it('vergleicht nur gleiche, schnelle Laufarten', () => {
    expect(laufUrteil([l('2027-01-03', 'locker', 3, 420), l('2027-01-10', 'locker', 3, 380)], HEUTE)).toBeUndefined();
    expect(laufUrteil([l('2027-01-03', 'tempo', 4, 330), l('2027-01-10', 'tempo', 4, 325)], HEUTE)).toMatchObject({ typ: 'tempo', urteil: 'besser' });
    expect(laufUrteil([l('2027-01-03', 'tempo', 4, 330), l('2027-01-10', 'tempo', 4, 334)], HEUTE)!.urteil).toBe('stabil');
    expect(laufUrteil([l('2027-01-03', 'tempo', 4, 330), l('2027-01-10', 'tempo', 4, 340)], HEUTE)!.urteil).toBe('schlechter');
    expect(laufUrteil([l('2027-01-03', 'tempo', 4, 330), l('2027-01-10', 'tempo', 8, 325)], HEUTE)).toBeUndefined();
    // 10 km im umgerechnet gleichen Tempo wie 5 km ist stabil.
    expect(laufUrteil([l('2027-01-03', 'test', 5, 330), l('2027-01-10', 'test', 10, 344)], HEUTE)!.urteil).toBe('stabil');
  });
  it('zählt Bewegung der letzten 7 Tage', () => {
    expect(bewegung([l('2027-02-04', 'locker', 3, 400), l('2027-02-03', 'locker', 9, 400), l('2027-02-10', 'locker', 2, 600)], [], HEUTE)).toEqual({ laufMinuten: 30, krafttage: 0 });
    expect(bewegung([], [], HEUTE, [{ datum: '2027-02-09', sek: 1200 }, { datum: '2027-01-09', sek: 1200 }]).laufMinuten).toBe(10);
  });
});

it('ordnet Körperwerte nach WHO ein', () => {
  expect(bmi(80, 200)).toBe(20);
  expect([18.44, 18.5, 24.94, 24.96, 30, 35, 40].map(bmiStufe)).toEqual([0, 1, 1, 2, 3, 4, 5]);
  expect([bauchStufe(94, 'm'), bauchStufe(95, 'm'), bauchStufe(103, 'm'), bauchStufe(81, 'w')]).toEqual([0, 1, 2, 1]);
  expect([liesWert('82,5', [30, 250]), liesWert('', [30, 250]), liesWert('8', [30, 250]), liesWert('1e2', [30, 250])]).toEqual([82.5, undefined, undefined, undefined]);
});
