import { describe, expect, it } from 'vitest';
import { erzeugePlan, KRAFT, leichtereSaetze } from '../daten/plan';
import { STARTUEBUNGEN } from '../daten/uebungen';
import type { Satz } from '../db/typen';
import { montagVon, plusTage, tagVon, wochentag } from './datum';
import { gewichtsliste, naechsterIndex, naechsteStufe, passt, scheibenVorrat, stangenGewicht, zerlege } from './gewichte';
import { dauer } from './text';
import { fuelleVor, laufText, schlageVor } from './training';

const MONTAG = '2026-12-28';
const { einheiten } = erzeugePlan('p', MONTAG, MONTAG);
const wer = (woche: number, tag: number) => einheiten.find((e) => e.woche === woche && e.tag === tag);

describe('Datum', () => {
  it('rechnet über Jahreswechsel und Sommerzeit', () => {
    expect(plusTage('2026-12-29', 5)).toBe('2027-01-03');
    expect(plusTage('2027-03-27', 2)).toBe('2027-03-29');
    expect(montagVon('2027-01-03')).toBe(MONTAG);
    expect(wochentag(MONTAG)).toBe(0);
    expect(tagVon(new Date(2027, 0, 1, 0, 5))).toBe('2027-01-01');
  });
});

describe('Plan', () => {
  it('kennt jede verwendete Übung genau einmal', () => {
    const ids = STARTUEBUNGEN.map((u) => u.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const v of KRAFT.flatMap((k) => k.uebungen)) expect(ids).toContain(v.uebungId);
  });
  it('verteilt die Woche wie im Konzept', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map((t) => wer(1, t)?.titel)).toEqual(
      ['Rücken und Haltung', 'Beine schwer', 'Schultern, Arme, Rumpf', undefined, 'Ganzkörper', undefined, 'Lockerer Lauf']);
    expect(einheiten).toHaveLength(12 * 5);
  });
  it('senkt die Sätze in Woche 4, 8 und 12', () => {
    expect([3, 2, 1].map(leichtereSaetze)).toEqual([2, 1, 1]);
    expect(wer(3, 1)!.uebungen[0]!.saetze).toBe(3);
    for (const w of [4, 8, 12]) expect(wer(w, 0)!.uebungen[0]!.saetze).toBe(2);
  });
  it('steigert den einen Lauf pro Woche langsam', () => {
    const km = einheiten.filter((e) => e.lauf).map((e) => e.lauf!.km);
    expect(km).toHaveLength(12);
    let laengster = km[0]!;
    for (const k of km) { expect(k - laengster).toBeLessThanOrEqual(0.5); laengster = Math.max(laengster, k); }
    for (const w of [4, 8, 12]) expect(km[w - 1]).toBeLessThan(km[w - 2]!);
  });
  it('legt nichts in die Vergangenheit', () => {
    const p = erzeugePlan('p', MONTAG, '2026-12-30').einheiten;
    expect(p[0]!.datum).toBe('2026-12-30');
  });
  it('beschreibt Läufe', () => {
    expect(laufText({ typ: 'intervalle', km: 4, anzahl: 4, paceVon: 330, paceBis: 330 })).toBe('4 × 1 km in 5:30 Min./km');
    expect(laufText(wer(1, 6)!.lauf!)).toBe('3 km in 6:35–7:05 Min./km');
  });
});

describe('Vorschlag für heute', () => {
  const v = (heute: string, erledigt: string[] = [], heuteTrainiert = false) =>
    schlageVor({ einheiten, erledigt: new Set(erledigt), heute, heuteTrainiert });
  const id = (tag: number) => `p-w1-t${tag}`;
  it('nimmt die geplante Einheit', () => expect(v('2026-12-29').einheit!.id).toBe(id(1)));
  it('holt Verpasstes an freien Tagen nach', () => {
    expect(v('2027-01-02', [id(0), id(1)])).toMatchObject({ art: 'nachholen', einheit: { id: id(4) } });
  });
  it('legt schwere Beine nie vor einen Lauf', () => {
    expect(v('2026-12-30', [id(0)])).toMatchObject({ art: 'nachholen', einheit: { id: id(1) } });
    expect(v('2027-01-02', [id(0), id(4)])).toMatchObject({ art: 'naechste', einheit: { id: id(6) } });
  });
  it('schlägt Ausgefallenes nicht mehr vor', () => {
    const mit = einheiten.map((e) => (e.id === id(1) ? { ...e, ausfall: { grund: 'krank' as const, eingetragenAm: '' } } : e));
    expect(schlageVor({ einheiten: mit, erledigt: new Set([id(0)]), heute: '2026-12-29', heuteTrainiert: false })).toMatchObject({ art: 'naechste', einheit: { id: id(4) } });
  });
  it('bietet am Mittwoch die Zusatzeinheit an', () => expect(v('2026-12-30', [id(0), id(1)]).art).toBe('optional'));
  it('drängt nach dem Training zu nichts mehr', () => {
    expect(v('2026-12-29', [id(1)], true)).toMatchObject({ art: 'naechste', einheit: { id: id(4) } });
  });
  it('zeigt vor dem Start die erste Einheit und danach das Ende', () => {
    expect(v('2026-12-27')).toMatchObject({ art: 'naechste', einheit: { id: id(0) }, grund: 'Heute ist frei. Als Nächstes morgen.' });
    expect(v('2027-06-01').art).toBe('ende');
  });
});

describe('Gewichte', () => {
  const vorrat = scheibenVorrat(false);
  it('zerlegt in Scheiben je Seite', () => {
    expect(zerlege(85, 20, vorrat)).toEqual([20, 10, 2.5]);
    expect(zerlege(20, 20, vorrat)).toEqual([]);
    expect(zerlege(15, 20, vorrat)).toEqual([]);
    expect(zerlege(140, 20, scheibenVorrat(true))).toEqual([25, 25, 10]);
  });
  it('zeigt bei krummen Werten das nächstleichtere Gewicht', () => expect(stangenGewicht(zerlege(61.7, 20, vorrat), 20)).toBe(60));
  it('überlädt die Stange nicht', () => {
    expect(passt(zerlege(400, 20, vorrat))).toBe(true);
    expect(passt(Array(7).fill(20))).toBe(false);
  });
  it('springt auf die nächste Stufe', () => {
    expect(naechsteStufe(61.7, 1, { stangeKg: 20 })).toBe(62.5);
    expect(naechsteStufe(61.7, -1, { stangeKg: 20 })).toBe(60);
    expect(naechsteStufe(60, 1, { stangeKg: 17.5 })).toBe(62.5);
    expect(naechsteStufe(20, -1, { stangeKg: 20 })).toBe(20);
    const liste = gewichtsliste('block', 1.25);
    expect(naechsteStufe(12, 1, { liste })).toBe(12.5);
    expect(naechsteStufe(1.25, -1, { liste })).toBe(1.25);
    expect(liste[naechsterIndex(liste, 12)]).toBe(12.5);
  });
});

describe('Vorausgefüllte Werte', () => {
  const vorgabe = { uebungId: 'x', saetze: 3, von: 8, bis: 12 };
  const s = (gewichtKg: number, wiederholungen: number): Satz => ({ id: `${Math.random()}`, workoutId: 'w', uebungId: 'x', nummer: 1, gewichtKg, wiederholungen, gespeichertAm: '' });
  it('beginnt ohne Vorgeschichte am unteren Rand', () => expect(fuelleVor({ vorgabe, heute: [], letztes: [], startKg: 20 })).toEqual({ gewichtKg: 20, menge: 8 }));
  it('übernimmt den gleichen Satz vom letzten Mal', () => {
    const letztes = [s(60, 10), s(60, 9), s(55, 9)];
    expect(fuelleVor({ vorgabe, heute: [], letztes })).toEqual({ gewichtKg: 60, menge: 10 });
    expect(fuelleVor({ vorgabe, heute: [s(60, 10), s(60, 9)], letztes })).toEqual({ gewichtKg: 55, menge: 9 });
  });
  it('behält ein heute geändertes Gewicht', () => {
    expect(fuelleVor({ vorgabe, heute: [s(62.5, 8)], letztes: [s(60, 10), s(60, 9)] })).toEqual({ gewichtKg: 62.5, menge: 9 });
  });
  it('funktioniert ohne Gewicht', () => {
    const z: Satz = { id: 'z', workoutId: 'w', uebungId: 'x', nummer: 1, sekunden: 40, gespeichertAm: '' };
    expect(fuelleVor({ vorgabe, heute: [z], letztes: [] })).toEqual({ menge: 40 });
  });
});

it('schreibt Zeiten', () => expect([dauer(330), dauer(7595), dauer(59.6)]).toEqual(['5:30', '2:06:35', '1:00']));
