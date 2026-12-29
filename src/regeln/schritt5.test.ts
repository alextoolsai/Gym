import { describe, expect, it } from 'vitest';
import { UEBUNGEN } from '../daten/katalog';
import type { Satz, Uebung } from '../db/typen';
import type { Sitzung } from './analyse';
import { plusTage } from './datum';
import { messpunkte, planstand, prognoseText, spanneText, trendlinie, zielprognose, type Messpunkt } from './prognose';
import { empfehle, rat, vorausgefuellt } from './steigerung';

const alle = new Map(UEBUNGEN.map((u) => [u.id, u]));
const HEUTE = '2027-03-01', geraet = { stangeKg: 20, kurzhantelSchrittKg: 2 };
const satz = (kg: number | undefined, n: number, i: number, zeit = false): Satz => ({ id: `${i}`, workoutId: 'w', uebungId: 'x', nummer: i + 1, gespeichertAm: '', ...(kg === undefined ? {} : { gewichtKg: kg }), ...(zeit ? { sekunden: n } : { wiederholungen: n }) });
const s = (tageHer: number, kg: number | undefined, mengen: number[], zaehlt = true, zeit = false): Sitzung => ({ workoutId: `${tageHer}`, datum: plusTage(HEUTE, -tageHer), zaehlt, saetze: mengen.map((n, i) => satz(kg, n, i, zeit)) });
const frage = (id: string, verlauf: Sitzung[], von: number, bis: number, mehr: { leichter?: boolean; u?: Partial<Uebung>; saetze?: number } = {}) =>
  empfehle({ u: { ...alle.get(id)!, ...mehr.u }, vorgabe: { uebungId: id, saetze: mehr.saetze ?? 3, von, bis }, verlauf, heute: HEUTE, leichter: mehr.leichter ?? false, geraet });
const kg = (e: ReturnType<typeof frage>) => e?.saetze[0]?.gewichtKg;

describe('Steigerung', () => {
  it('erhöht erst, wenn alle Sätze oben ankommen', () => {
    expect(kg(frage('kniebeuge', [s(7, 80, [8, 8, 8])], 6, 8))).toBe(85);
    expect(kg(frage('bankdruecken', [s(7, 60, [12, 12, 12])], 8, 12))).toBe(62.5);
    expect(kg(frage('schulterdruecken', [s(7, 14, [12, 13, 12])], 8, 12))).toBe(16);
    expect(kg(frage('latzug', [s(7, 50, [12, 12, 12])], 8, 12, { u: { abstufungKg: 5 } }))).toBe(55);
    expect(kg(frage('latzug', [s(7, 50, [12, 12, 12])], 8, 12, { u: { abstufungKg: 1.25 } }))).toBe(52.5);
    expect(frage('kniebeuge', [s(7, 80, [8, 8, 8])], 6, 8)).toMatchObject({ art: 'steigern', saetze: [{ menge: 6 }, { menge: 6 }, { menge: 6 }] });
    expect(kg(frage('kniebeuge', [s(7, 80, [8, 8, 7])], 6, 8))).toBe(80);
    // Zwei Sätze reichen nicht, wenn drei geplant sind.
    expect(frage('kniebeuge', [s(7, 80, [8, 8])], 6, 8)?.art).toBe('halten');
  });
  it('nimmt beim Klimmzug Hilfe weg', () => {
    const e = frage('klimmzug-unterstuetzt', [s(7, 25, [10, 10, 10])], 6, 10, { u: { abstufungKg: 5 } });
    expect(kg(e)).toBe(20);
    expect(e?.kurz(0)).toBe('5 kg weniger Hilfe, Ziel 6–10 Wdh.');
    expect(kg(frage('klimmzug-unterstuetzt', [s(7, 5, [10, 10, 10])], 6, 10, { u: { abstufungKg: 5 } }))).toBe(5);
  });
  it('hält das Gewicht und will eine Wiederholung mehr, füllt sie aber nicht vor', () => {
    const v = [s(7, 60, [9, 8, 8])], e = frage('bankdruecken', v, 8, 12)!;
    expect(e.saetze.map((x) => x.menge)).toEqual([10, 9, 9]);
    expect(e.kurz(0)).toBe('zuletzt 60 kg × 9, Ziel 10 Wdh.');
    expect(vorausgefuellt(e, v[0]!.saetze).map((x) => [x.gewichtKg, x.wiederholungen])).toEqual([[60, 9], [60, 8], [60, 8]]);
  });
  it('senkt erst nach zwei verfehlten Einheiten und danach nicht gleich noch einmal', () => {
    expect(frage('bankdruecken', [s(7, 60, [7, 6, 6])], 8, 12)?.art).toBe('halten');
    const e = frage('bankdruecken', [s(14, 60, [7, 7, 6]), s(7, 60, [7, 6, 6])], 8, 12)!;
    expect([e.art, kg(e)]).toEqual(['senken', 55]);
    expect(frage('bankdruecken', [s(14, 60, [7, 7, 6]), s(7, 55, [7, 7, 6])], 8, 12)?.art).toBe('halten');
    // Ein einzelner schwacher letzter Satz ist normale Ermüdung.
    expect(frage('bankdruecken', [s(14, 60, [9, 8, 7]), s(7, 60, [9, 8, 7])], 8, 12)?.art).toBe('halten');
  });
  it('steigt nach mehr als 14 Tagen leichter ein', () => {
    expect(frage('bankdruecken', [s(14, 60, [12, 12, 12])], 8, 12)?.art).toBe('steigern');
    const e = frage('bankdruecken', [s(15, 100, [12, 12, 12])], 8, 12)!;
    expect([e.art, kg(e)]).toEqual(['pause', 90]);
  });
  it('steigert in leichteren Wochen nicht und nimmt sie nicht als Maßstab', () => {
    expect(frage('bankdruecken', [s(7, 60, [12, 12, 12])], 8, 12, { leichter: true })).toMatchObject({ art: 'leicht', saetze: [{ gewichtKg: 60 }, {}, {}] });
    expect(kg(frage('bankdruecken', [s(14, 60, [12, 12, 12]), s(7, 40, [8, 8], false)], 8, 12))).toBe(62.5);
  });
  it('kennt Körpergewicht, Zeit und fehlende Daten', () => {
    expect(frage('liegestuetz', [s(7, undefined, [15, 15, 15])], 8, 15)?.saetze[0]).toEqual({ menge: 16 });
    const e = frage('unterarmstuetz', [s(7, undefined, [35, 35, 30], true, true)], 30, 45)!;
    expect(e.saetze.map((x) => x.menge)).toEqual([40, 40, 35]);
    expect(vorausgefuellt(e, s(7, undefined, [35, 35, 30], true, true).saetze)[0]!.sekunden).toBe(35);
    expect(frage('kniebeuge', [], 6, 8)).toBeUndefined();
    expect(frage('fahrrad', [s(7, undefined, [600], true, true)], 600, 1200)).toBeUndefined();
  });
  it('rät bei Stillstand erst nach vier Wochen zu einer Änderung', () => {
    const l = (abstand: number) => [5, 4, 3, 2, 1, 0].map((i) => s(i * abstand, 60, [8]));
    const stabil = { einheiten: 6, trend: { urteil: 'stabil' as const, prozent: 0 } };
    expect(rat(stabil, l(7))).toContain('Satz dazu');
    expect(rat(stabil, l(3))).toContain('Noch kein Grund');
  });
});

const reihe = (n: number, start: number, proWoche: number, wackeln = 0): Messpunkt[] => Array.from({ length: n }, (_, i) => ({ datum: plusTage(HEUTE, (i - n + 1) * 7), wert: start + i * proWoche + (i % 2 ? wackeln : -wackeln) }));
describe('Prognose', () => {
  it('nennt eine Zeitspanne, wenn der Trend klar steigt', () => {
    const p = zielprognose(reihe(8, 80, 1), 92, HEUTE);
    expect(p).toEqual({ art: 'spanne', von: '2027-03-31', bis: '2027-04-14' });
    expect(prognoseText(p, HEUTE)).toBe('Voraussichtlich Ende März bis Mitte April');
  });
  it('nennt ohne Grundlage kein Datum', () => {
    expect(zielprognose(reihe(5, 80, 1), 92, HEUTE)).toMatchObject({ art: 'wenig', einheiten: 5 });
    // Sechs Einheiten in unter vier Wochen reichen nicht.
    expect(zielprognose(reihe(6, 80, 1).map((p, i) => ({ ...p, datum: plusTage(HEUTE, (i - 5) * 4) })), 92, HEUTE).art).toBe('wenig');
    expect(zielprognose(reihe(8, 80, 0), 92, HEUTE).art).toBe('flach');
    expect(zielprognose(reihe(8, 80, -1), 92, HEUTE).art).toBe('flach');
    expect(zielprognose(reihe(8, 80, 0.3, 6), 92, HEUTE).art).toBe('flach');
    expect(zielprognose(reihe(8, 80, 0.2), 120, HEUTE).art).toBe('weit');
    expect(zielprognose(reihe(8, 80, 1), 92, plusTage(HEUTE, 50)).art).toBe('alt');
    expect(zielprognose([], 92, HEUTE)).toMatchObject({ art: 'wenig', einheiten: 0 });
    expect(zielprognose(reihe(3, 80, 6), 92, HEUTE).art).toBe('erreicht');
  });
  it('schreibt Zeiträume kurz', () => {
    expect(spanneText('2027-05-02', '2027-05-09', HEUTE)).toBe('Anfang Mai');
    expect(spanneText('2027-12-25', '2028-01-15', HEUTE)).toBe('Ende Dezember bis Mitte Januar 2028');
  });
  it('misst ohne leichtere Wochen und braucht für Klimmzüge das Körpergewicht', () => {
    expect(messpunkte([s(14, 60, [10]), s(7, 40, [10], false)], alle.get('bankdruecken')!, () => undefined)).toEqual([{ datum: plusTage(HEUTE, -14), wert: 80 }]);
    expect(messpunkte([s(7, 20, [10])], alle.get('klimmzug-unterstuetzt')!, () => undefined)).toEqual([]);
  });
  it('rechnet die Prognose im Plan nur mit damaligem Wissen', () => {
    const plan = { id: 'p', zielIds: [], startdatum: plusTage(HEUTE, -77), laufzeitWochen: 12, krafttage: [], lauftage: [], leichtereWochen: [] };
    // Erst 7 Wochen Anstieg, dann Stillstand: Das Ergebnis bleibt unter der Prognose.
    const l = Array.from({ length: 12 }, (_, i) => s((11 - i) * 7, 60 + Math.min(i, 6) * 2.5, [1]));
    const [z] = planstand(plan, new Map([['bankdruecken', l]]), alle, () => undefined);
    expect(z!.prognose!.am).toBe(l[5]!.datum);
    expect(z!.jetzt!).toBeLessThan(z!.prognose!.von);
    expect(planstand(plan, new Map([['bankdruecken', l.slice(0, 2)]]), alle, () => undefined)).toEqual([]);
  });
  it('erkennt eine Linie ohne Streuung', () => expect(trendlinie(reihe(8, 80, 1), HEUTE)).toMatchObject({ art: 'aufwaerts', wert: 87 }));
});
