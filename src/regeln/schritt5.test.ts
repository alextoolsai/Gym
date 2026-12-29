import { describe, expect, it } from 'vitest';
import { UEBUNGEN } from '../daten/katalog';
import { KRAFT, LAUFPLAN } from '../daten/plan';
import type { Lauf, Planwunsch, Satz, Uebung } from '../db/typen';
import type { Sitzung } from './analyse';
import { plusTage } from './datum';
import { bauePlan, HAUPTZIELE, laufKm, NEBENZIELE, STANDARDWUNSCH, startKm, wochenVorlage } from './planer';
import { messpunkte, planstand, prognoseText, spanneText, trendlinie, zielprognose, type Messpunkt } from './prognose';
import { empfehle, rat, vorausgefuellt } from './steigerung';
import { geschaetzteMinuten } from './training';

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

describe('Planer', () => {
  const baue = (w: Partial<Planwunsch>, laeufe: Lauf[] = []) => { const wunsch = { ...STANDARDWUNSCH, ...w }; return bauePlan({ id: 'p', montag: '2027-03-29', wunsch, woche: wochenVorlage(wunsch, alle), laeufe, heute: HEUTE }); };
  it('erzeugt einen vollständigen 12-Wochen-Plan, der dem bisherigen entspricht', () => {
    const { plan, einheiten } = baue({});
    expect(einheiten).toHaveLength(48);
    expect(plan.leichtereWochen).toEqual([4, 8, 12]);
    expect(einheiten.slice(0, 4).map((e) => [e.datum, e.titel])).toEqual([['2027-03-29', 'Rücken und Haltung'], ['2027-03-30', 'Beine schwer'], ['2027-04-02', 'Ganzkörper'], ['2027-04-04', 'Lockerer Lauf']]);
    expect(einheiten[0]!.uebungen.slice(0, 5)).toEqual(KRAFT[0]!.uebungen);
    expect(einheiten.filter((e) => e.lauf).map((e) => e.lauf)).toEqual(LAUFPLAN);
    expect(einheiten.at(-1)!.datum).toBe('2027-06-20');
    expect(new Set(einheiten.map((e) => e.id)).size).toBe(48);
  });
  it('hält für alle Ziele, Tage und Zeiten die Regeln ein', () => {
    const tage = [[0, 3], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 3, 4]], neben = Object.keys(NEBENZIELE) as Planwunsch['neben'];
    for (const haupt of Object.keys(HAUPTZIELE) as Planwunsch['haupt'][]) for (const krafttage of tage) for (const minuten of [30, 45, 60, 75]) for (const n of [[], ...neben.map((x) => [x]), ['beweglichkeit', 'ausdauer']] as Planwunsch['neben'][]) {
      const w = { ...STANDARDWUNSCH, haupt, krafttage, minuten, neben: n }, woche = wochenVorlage(w, alle), name = `${haupt} ${krafttage} ${minuten} ${n}`;
      expect(woche.map((e) => e.tag), name).toEqual(krafttage);
      expect(new Set(woche.map((e) => e.titel)).size, name).toBe(woche.length);
      for (const e of woche) {
        expect(e.uebungen.every((x) => alle.has(x.uebungId)), name).toBe(true);
        expect(new Set(e.uebungen.map((x) => x.uebungId)).size, name).toBe(e.uebungen.length);
        expect(e.uebungen.length, name).toBeGreaterThanOrEqual(3);
        expect(geschaetzteMinuten(e.uebungen, alle), `${name} ${e.titel}`).toBeLessThanOrEqual(minuten);
      }
    }
  });
  it('legt schwere Beine nicht vor den Lauf', () => {
    const w = wochenVorlage({ ...STANDARDWUNSCH, krafttage: [1, 3, 5] }, alle);
    expect(w.find((e) => e.tag === 5)!.titel).not.toBe('Beine schwer');
    expect(wochenVorlage({ ...STANDARDWUNSCH, haupt: 'beine', krafttage: [0, 2, 5], lauftage: [6] }, alle).find((e) => e.tag === 5)!.titel).toBe('Rücken und Haltung');
  });
  it('baut Läufe dort weiter auf, wo du stehst', () => {
    const lauf = (tageHer: number, distanzKm: number): Lauf => ({ id: `${tageHer}`, datum: plusTage(HEUTE, -tageHer), typ: 'locker', distanzKm, dauerSek: 1, paceSekProKm: 400, test: false });
    expect([startKm([], HEUTE), startKm([lauf(3, 6), lauf(10, 7)], HEUTE), startKm([lauf(60, 12)], HEUTE)]).toEqual([3, 6.5, 3]);
    expect(Math.max(...laufKm(26, 6.5))).toBe(10);
    const e = baue({ lauftage: [2, 6], neben: ['laufleistung'] }).einheiten.filter((x) => x.lauf);
    expect(e.filter((x) => x.lauf!.typ === 'tempo').map((x) => x.woche)).toEqual([5, 6, 7, 9, 10, 11]);
    expect(e.at(-1)!.lauf).toEqual({ typ: 'test', km: 5 });
    expect(baue({ lauftage: [] }).einheiten).toHaveLength(36);
  });
});
