import { describe, expect, it } from 'vitest';
import { ANDERE_NAMEN, ohneGeraete, UEBUNGEN } from '../daten/katalog';
import { KRAFT } from '../daten/plan';
import { STARTUEBUNGEN, TEILBEREICHE } from '../daten/uebungen';
import type { Satz, Uebung } from '../db/typen';
import { saetzeJeMuskel, uebungsTrend, vergleicheMitLetztem, type Sitzung } from './analyse';
import { aendereVorgabe, standardVorgabe } from './planung';
import { bereichText, geschaetzteMinuten, satzText } from './training';
import { ABSCHNITTE, abschnittVon, filtere, fuerUnterwegs, GERAETE, geraetVon, istKraft } from './uebungen';

const alle = new Map(UEBUNGEN.map((u) => [u.id, u]));
const namen = (l: Uebung[]) => l.map((u) => u.name);

describe('Katalog', () => {
  it('hat 120 bis 150 eindeutige, vollständige Übungen aller Arten', () => {
    expect(UEBUNGEN.length).toBeGreaterThanOrEqual(120);
    expect(UEBUNGEN.length).toBeLessThanOrEqual(150);
    expect(alle.size).toBe(UEBUNGEN.length);
    expect(new Set(namen(UEBUNGEN)).size).toBe(UEBUNGEN.length);
    expect(new Set(UEBUNGEN.map((u) => u.art)).size).toBe(5);
    for (const u of UEBUNGEN) {
      expect(Object.values(u.kurztext).every((t) => t.length > 10 && t.endsWith('.')), u.id).toBe(true);
      expect(ABSCHNITTE, u.id).toContain(abschnittVon(u));
      expect(GERAETE, u.id).toContain(geraetVon(u));
      expect(u.messart === 'gewicht', u.id).toBe(u.geraetetyp !== 'ohne');
    }
    for (const id of Object.keys(ANDERE_NAMEN)) expect(alle.has(id), id).toBe(true);
  });
  it('lässt die Startübungen bis auf die Alternative unverändert', () => {
    for (const s of STARTUEBUNGEN) { const { alternativeUnterwegsId: _, ...rest } = alle.get(s.id)!; expect(rest).toEqual(s); }
  });
  it('ordnet jede Kraftübung genau einem Teilbereich der Analyse zu', () => {
    for (const u of UEBUNGEN.filter((x) => istKraft(x) && x.muskelgruppen[0] !== 'Nacken')) {
      expect(Object.values(TEILBEREICHE).filter((t) => (t.muskeln as readonly string[]).includes(u.muskelgruppen[0]!)).length, u.id).toBe(1);
    }
  });
  it('kennt zu jeder Übung mit Gerät eine ohne', () => {
    for (const u of UEBUNGEN) if (!ohneGeraete(u)) expect(ohneGeraete(alle.get(u.alternativeUnterwegsId!)!), u.id).toBe(true);
  });
});

describe('Unterwegs', () => {
  it('ersetzt jede Einheit des Plans ohne Geräte und ohne Doppelte', () => {
    for (const k of KRAFT) {
      const neu = fuerUnterwegs(k.uebungen, alle);
      expect(neu.every((v) => ohneGeraete(alle.get(v.uebungId)!)), k.titel).toBe(true);
      expect(new Set(neu.map((v) => v.uebungId)).size).toBe(k.uebungen.length);
      expect(neu.map((v) => v.saetze)).toEqual(k.uebungen.map((v) => v.saetze));
    }
    expect(fuerUnterwegs(KRAFT[1]!.uebungen, alle).map((v) => v.uebungId)).toEqual(['split-squat-ohne', 'kreuzheben-einbeinig', 'ausfallschritt-rueckwaerts', 'wadenheben-einbeinig', 'unterarmstuetz']);
  });
  it('weicht aus, wenn die Alternative schon dabei ist', () => {
    const v = (uebungId: string) => ({ uebungId, saetze: 3, von: 8, bis: 12 });
    const neu = fuerUnterwegs(['kniebeuge', 'bulgarian-split-squat', 'bankdruecken', 'brustpresse', 'liegestuetz'].map(v), alle).map((x) => x.uebungId);
    expect(new Set(neu).size).toBe(5);
    expect(neu.every((id) => ohneGeraete(alle.get(id)!))).toBe(true);
    expect(neu[4]).toBe('liegestuetz');
  });
});

describe('Suche und Filter', () => {
  const suche = (s: string) => namen(filtere(UEBUNGEN, { suche: s }));
  it('findet Umlaute, Teilworte und andere Namen', () => {
    expect(suche('bankdruck')).toContain('Schrägbankdrücken Kurzhantel');
    expect(suche('rueckenstrecker')).toEqual(suche('Rückenstrecker'));
    expect(suche('bench press')).toEqual(['Bankdrücken']);
    expect(suche('kurzhantel rudern')).toContain('Rudern einarmig mit Kurzhantel');
    expect(suche('xyz')).toEqual([]);
    expect(suche('  ')).toHaveLength(UEBUNGEN.length);
  });
  it('verbindet Filter und stellt den Hauptmuskel nach vorn', () => {
    const l = filtere(UEBUNGEN, { suche: '', muskel: 'Bizeps' }), n = l.filter((u) => u.muskelgruppen[0] === 'Bizeps').length;
    expect(l.slice(0, n).every((u) => u.muskelgruppen[0] === 'Bizeps')).toBe(true);
    expect(l.length).toBeGreaterThan(n);
    expect(filtere(UEBUNGEN, { suche: '', geraet: 'Maschine', art: 'kraft', niveau: 'anfang', muskel: 'Waden' }).map((u) => u.id).sort()).toEqual(['wadenheben', 'wadenheben-sitzend', 'wadenpresse']);
  });
});

describe('Zeiten', () => {
  it('zeigt lange Zeiten in Minuten und ändert sie in passenden Schritten', () => {
    const v = standardVorgabe(alle.get('fahrrad')!);
    expect([bereichText(v, true), bereichText({ von: 30, bis: 45 }, true), bereichText({ von: 90, bis: 150 }, true)]).toEqual(['10–20 Min.', '30–45 Sek.', '90 Sek. bis 2:30 Min.']);
    expect(aendereVorgabe(v, 'von', 1, 'sekunden').von).toBe(660);
    expect(aendereVorgabe({ ...v, von: 300 }, 'von', -1, 'sekunden').von).toBe(270);
    expect(aendereVorgabe({ ...v, von: 120 }, 'von', -1, 'sekunden').von).toBe(115);
    expect(satzText({ sekunden: 600 } as Satz, undefined)).toBe('10:00 Min.');
    expect(geschaetzteMinuten([v], alle)).toBe(20);
  });
});

it('hält Dehnen und Ausdauer aus Sätzen und Trends heraus', () => {
  const l = (uebungId: string): Sitzung[] => Array.from({ length: 6 }, (_, i) => ({ workoutId: `${i}`, datum: `2027-01-0${i + 1}`, zaehlt: true, saetze: [{ id: `${i}`, workoutId: `${i}`, uebungId, nummer: 1, sekunden: 30 + i, gespeichertAm: '' }] }));
  const s = new Map([['dehnen-waden', l('dehnen-waden')], ['fahrrad', l('fahrrad')], ['wandsitz', l('wandsitz')]]);
  expect([...saetzeJeMuskel(s, alle, '2027-01-01', '2027-01-07').keys()]).toEqual(['Oberschenkel vorne', 'Gesäß']);
  expect(uebungsTrend(s.get('fahrrad')!, alle.get('fahrrad')!, () => undefined, '2027-01-08').trend).toBeUndefined();
  expect(uebungsTrend(s.get('wandsitz')!, alle.get('wandsitz')!, () => undefined, '2027-01-08').trend).toBeDefined();
  expect(vergleicheMitLetztem(s.get('fahrrad')![1]!, s.get('fahrrad')![0]!, alle.get('fahrrad')!, () => undefined)).toBeUndefined();
});
