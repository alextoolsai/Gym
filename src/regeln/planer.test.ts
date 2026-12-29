import { describe, expect, it } from 'vitest';
import { UEBUNGEN } from '../daten/katalog';
import { AUFTEILUNG, BESCHWERDEN, EINHEITEN, MUSTER, STARTANTEIL } from '../daten/muster';
import type { Beschwerde, Hauptziel, Lauf, Plan, Planwunsch } from '../db/typen';
import { plusTage } from './datum';
import { bauePlan, bilanz, grundtempo, HAUPTZIELE, kategorieVon, laufKm, mische, mischungFuer, mischungVon, startKm, vorgabeWunsch, wochenVorlage, wunschVon } from './planer';
import { startgewicht, type Profil } from './profil';
import { SCHWELLEN } from './schwellen';
import { geschaetzteMinuten, laufText } from './training';
import { schaetzeEin, vorschlagsziel, wochenFuer, zielarten } from './ziel';

const alle = new Map(UEBUNGEN.map((u) => [u.id, u])), HEUTE = '2027-03-01', geraet = { stangeKg: 20, kurzhantelSchrittKg: 2 };
const mann: Profil = { geschlecht: 'm', alter: 30, groesseCm: 182, gewichtKg: 82, erfahrung: 'mittel', beschwerden: [] };
const frau: Profil = { geschlecht: 'w', alter: 27, groesseCm: 167, gewichtKg: 60, erfahrung: 'anfang', beschwerden: [] };
const w = (h: Hauptziel, p: Profil, x: Partial<Planwunsch> = {}): Planwunsch => ({ ...vorgabeWunsch(h, p), ...x });
const ids = (x: Planwunsch, p: Profil) => wochenVorlage(x, p, alle).flatMap((e) => e.uebungen.map((v) => v.uebungId));
const ZIELE = Object.keys(HAUPTZIELE) as Hauptziel[];

describe('Bausteine', () => {
  it('kennt jede Übung aus den Listen', () => {
    const genannt = [...Object.values(MUSTER).flatMap((m) => m.uebungen as readonly string[]), ...Object.keys(STARTANTEIL), ...Object.values(BESCHWERDEN).flatMap((b) => `${b.meiden} ${b.ungern}`.split(' '))];
    expect(genannt.filter((id) => !alle.has(id))).toEqual([]);
    expect(Object.values(AUFTEILUNG).flat(2).filter((k) => !EINHEITEN[k])).toEqual([]);
  });
  it('hat für jede Kraftübung mit Gewicht einen Einstieg', () => {
    expect(UEBUNGEN.filter((u) => u.messart === 'gewicht' && !STARTANTEIL[u.id]).map((u) => u.id)).toEqual([]);
  });
});

describe('Vorschlag', () => {
  it('hält für alle Ziele, Tage, Zeiten, Orte und Personen die Regeln ein', () => {
    const tage = [[0, 3], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 4, 5], [0, 1, 2, 3, 4, 5]], personen: Profil[] = [mann, frau, { erfahrung: 'anfang', beschwerden: ['knie', 'ruecken', 'schulter'], alter: 68, gewichtKg: 95, groesseCm: 170 }, { ...mann, erfahrung: 'fortgeschritten' }];
    for (const p of personen) for (const h of ZIELE) for (const krafttage of tage) for (const minuten of [30, 45, 60, 90]) for (const ort of ['studio', 'zuhause', 'ohne'] as const) {
      const x = w(h, p, { krafttage, ausdauertage: [], minuten, ort }), wunsch = { ...x, mischung: mischungFuer(ort, x.mischung) }, woche = wochenVorlage(wunsch, p, alle), name = `${h} ${krafttage} ${minuten} ${ort} ${p.alter}`;
      expect(woche.map((e) => e.tag), name).toEqual(krafttage);
      expect(new Set(woche.map((e) => e.titel)).size, name).toBe(woche.length);
      const gemieden = p.beschwerden.flatMap((b: Beschwerde) => BESCHWERDEN[b].meiden.split(' '));
      for (const e of woche) {
        const liste = e.uebungen.map((v) => v.uebungId);
        expect(new Set(liste).size, name).toBe(liste.length);
        expect(liste.length, `${name} ${e.titel}`).toBeGreaterThanOrEqual(3);
        expect(geschaetzteMinuten(e.uebungen, alle), `${name} ${e.titel}`).toBeLessThanOrEqual(minuten);
        expect(liste.filter((id) => gemieden.includes(id)), name).toEqual([]);
        if (ort === 'ohne') expect(liste.filter((id) => !['Ohne Geräte', 'Rucksack'].includes(alle.get(id)!.equipment[0]!)), name).toEqual([]);
        if (ort === 'zuhause') expect(liste.filter((id) => !['Ohne Geräte', 'Rucksack', 'Kurzhanteln'].includes(alle.get(id)!.equipment[0]!)), name).toEqual([]);
      }
      const zuViel = bilanz(woche, alle, h, p.erfahrung).filter((b) => b.saetze > b.bis * 1.1);
      expect(zuViel, name).toEqual([]);
    }
  });
  it('trifft die gewünschte Mischung und lässt Ausgeschlossenes ganz weg', () => {
    for (const mischung of [{ maschine: 40, frei: 40, koerper: 20 }, { maschine: 20, frei: 70, koerper: 10 }, { maschine: 70, frei: 20, koerper: 10 }]) {
      const m = mischungVon(wochenVorlage(w('fitness', mann, { mischung }), mann, alle), alle);
      for (const k of ['maschine', 'frei', 'koerper'] as const) expect(Math.abs(m[k] - mischung[k]), `${k} ${JSON.stringify(m)}`).toBeLessThanOrEqual(12);
    }
    const nurGewichte = ids(w('muskelaufbau', mann, { mischung: { maschine: 50, frei: 50, koerper: 0 }, beweglich: false }), mann).map((id) => alle.get(id)!);
    // Rumpf und Waden gibt es nur teilweise mit Gewicht.
    expect(nurGewichte.filter((u) => kategorieVon(u) === 'koerper' && !['Bauch', 'Seitlicher Rumpf', 'Unterer Rücken', 'Waden'].includes(u.muskelgruppen[0]!)).map((u) => u.id)).toEqual([]);
  });
  it('lässt bei genug Zeit keinen Muskel ganz aus', () => {
    for (const p of [mann, frau]) for (const h of ZIELE) for (const krafttage of [[0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 4, 5]]) {
      const leer = bilanz(wochenVorlage(w(h, p, { krafttage, minuten: 60 }), p, alle), alle, h, p.erfahrung).filter((b) => b.saetze === 0).map((b) => b.muskel);
      expect(leer, `${h} ${krafttage.length} ${p.geschlecht}`).toEqual([]);
    }
  });
  it('gibt Schwerpunkten mehr Sätze', () => {
    const saetze = (schwerpunkte: Planwunsch['schwerpunkte'], muskel: string) => bilanz(wochenVorlage(w('muskelaufbau', mann, { schwerpunkte }), mann, alle), alle, 'muskelaufbau', 'mittel').find((b) => b.muskel === muskel)!.saetze;
    expect(saetze(['gesaess'], 'Gesäß')).toBeGreaterThan(saetze(['brust'], 'Gesäß'));
    expect(saetze(['brust'], 'Brust')).toBeGreaterThan(saetze(['gesaess'], 'Brust'));
    expect(saetze(['arme'], 'Bizeps')).toBeGreaterThan(saetze([], 'Bizeps'));
  });
  it('richtet Wiederholungen und Pausen nach Ziel und Person', () => {
    const erste = (h: Hauptziel, p: Profil) => wochenVorlage(w(h, p, { krafttage: [0, 1, 3, 4] }), p, alle)[0]!.uebungen[0]!;
    expect(erste('kraft', mann)).toMatchObject({ von: 3, bis: 6, pauseSek: 180 });
    expect(erste('kraft', { ...mann, alter: 55 })).toMatchObject({ von: 5, bis: 8 });
    expect(erste('muskelaufbau', mann)).toMatchObject({ von: 6, bis: 10, pauseSek: 120 });
  });
  it('schlägt Frauen und Männern beim Formen andere Schwerpunkte vor, bei Kraft dieselben', () => {
    expect(vorgabeWunsch('definition', frau).schwerpunkte).toEqual(['gesaess', 'beine']);
    expect(vorgabeWunsch('muskelaufbau', mann).schwerpunkte).toEqual(['brust', 'ruecken']);
    expect(vorgabeWunsch('kraft', frau).schwerpunkte).toEqual([]);
  });
  it('nimmt keine Langhantel, wenn schon die leere Stange zu schwer wäre', () => {
    expect(ids(w('kraft', { ...frau, gewichtKg: 50 }), { ...frau, gewichtKg: 50 }).filter((id) => ['bankdruecken', 'schulterdruecken-langhantel'].includes(id))).toEqual([]);
  });
  it('schiebt die Mischung in Zehnerschritten und bleibt bei 100', () => {
    expect(mische({ maschine: 40, frei: 40, koerper: 20 }, 'koerper', 1, ['maschine', 'frei', 'koerper'])).toEqual({ maschine: 30, frei: 40, koerper: 30 });
    expect(mische({ maschine: 0, frei: 100, koerper: 0 }, 'frei', 1, ['frei', 'koerper'])).toEqual({ maschine: 0, frei: 100, koerper: 0 });
  });
});

describe('Startgewicht', () => {
  const g = (id: string, p: Profil, bis = 10) => startgewicht(alle.get(id)!, p, bis, geraet);
  it('hängt von Gewicht, Geschlecht, Erfahrung, Alter und Wiederholungen ab', () => {
    const basis = g('beinpresse', mann)!;
    expect(basis).toBeGreaterThan(80);
    expect(g('beinpresse', { ...mann, gewichtKg: 65 })!).toBeLessThan(basis);
    expect(g('beinpresse', { ...mann, geschlecht: 'w' })!).toBeLessThan(basis);
    expect(g('beinpresse', { ...mann, erfahrung: 'anfang' })!).toBeLessThan(basis);
    expect(g('beinpresse', { ...mann, alter: 70 })!).toBeLessThan(basis);
    expect(g('beinpresse', mann, 15)!).toBeLessThan(basis);
  });
  it('liegt auf einer Stufe des Geräts und rät ohne Körpergewicht nicht', () => {
    expect((g('bankdruecken', mann)! - 20) % 2.5).toBe(0);
    expect(g('bankdruecken', { ...frau, gewichtKg: 45 })).toBe(20);
    expect(g('bankdruecken', { erfahrung: 'mittel', beschwerden: [] })).toBeUndefined();
  });
  it('gibt beim Klimmzug weniger Starken mehr Hilfe', () => expect(g('klimmzug-unterstuetzt', { ...mann, erfahrung: 'anfang' })!).toBeGreaterThan(g('klimmzug-unterstuetzt', mann)!));
});

describe('Ziel und Termin', () => {
  it('beurteilt den Termin nach Erfahrung und Alter', () => {
    const x = w('kraft', mann, { wochen: 12 }), z = vorschlagsziel('kraft', 12, x, mann)!;
    expect(z).toEqual({ art: 'kraft', start: 0, wert: 8 });
    expect(schaetzeEin(z, 12, x, mann)).toMatchObject({ art: 'realistisch' });
    expect(schaetzeEin({ ...z, wert: 10 }, 12, x, mann)).toMatchObject({ art: 'ehrgeizig' });
    expect(schaetzeEin({ ...z, wert: 20 }, 12, x, mann)).toMatchObject({ art: 'schnell', wochen: 27 });
    expect(wochenFuer(z, x, { ...mann, alter: 60 })!).toBeGreaterThan(wochenFuer(z, x, mann)!);
  });
  it('schützt beim Abnehmen vor Untergewicht', () => {
    const x = w('definition', frau);
    expect(schaetzeEin({ art: 'gewicht', start: 60, wert: 50 }, 26, x, frau)).toMatchObject({ art: 'gesperrt' });
    expect(vorschlagsziel('gewicht', 12, x, frau)!.wert).toBeGreaterThanOrEqual(55.5);
    expect(vorschlagsziel('gewicht', 12, x, { ...frau, gewichtKg: 54 })).toBeUndefined();
    expect(zielarten(x, { erfahrung: 'anfang', beschwerden: [] })).toEqual(['kraft']);
  });
  it('schlägt immer etwas vor, das in der Zeit geht', () => {
    for (const p of [mann, frau]) for (const h of ZIELE) for (const wochen of [4, 8, 12, 26, 52]) {
      const x = w(h, p, { wochen }), art = zielarten(x, p)[0]!, z = vorschlagsziel(art, wochen, x, p), e = z && schaetzeEin(z, wochen, x, p);
      if (e && z.art !== 'strecke') expect(e.art, `${h} ${wochen} ${JSON.stringify([z, e])}`).toBe('realistisch');
    }
  });
  it('baut die Strecke bis zum Zieltag auf', () => {
    const x = w('ausdauer', mann, { wochen: 16, startKm: 3, ausdauertage: [2, 6] }), z = { art: 'strecke' as const, start: 3, wert: 10 }, wunsch = { ...x, ziel: z };
    expect(schaetzeEin(z, 26, wunsch, mann)).toMatchObject({ art: 'realistisch' });
    const l = bauePlan({ id: 'p', montag: HEUTE, wunsch: { ...wunsch, wochen: 26 }, woche: wochenVorlage(wunsch, mann, alle), profil: mann }).einheiten.filter((e) => e.lauf);
    expect(l).toHaveLength(52);
    expect(l.at(-1)!.lauf).toEqual({ typ: 'test', km: 10 });
    expect(l.at(-1)!.tag).toBe(6);
  });
});

describe('Ganzer Plan', () => {
  it('setzt leichtere Wochen, ab 60 jede dritte', () => {
    const plan = (p: Profil) => { const x = w('fitness', p); return bauePlan({ id: 'p', montag: HEUTE, wunsch: x, woche: wochenVorlage(x, p, alle), profil: p, tempo: 360 }); };
    expect(plan(mann).plan.leichtereWochen).toEqual([4, 8, 12]);
    expect(plan({ ...mann, alter: 64 }).plan.leichtereWochen).toEqual([3, 6, 9, 12]);
    const { einheiten } = plan(mann), a = einheiten.filter((e) => e.vorlage === einheiten[0]!.vorlage);
    expect(a).toHaveLength(12);
    expect(a[3]!.uebungen[0]!.saetze).toBeLessThan(a[0]!.uebungen[0]!.saetze);
    expect(new Set(einheiten.map((e) => e.id)).size).toBe(einheiten.length);
    expect(einheiten.at(-1)!.datum).toBe(plusTage(HEUTE, 83));
    expect(einheiten.find((e) => e.lauf)!.lauf).toMatchObject({ typ: 'locker', km: 3, paceVon: 395, paceBis: 425 });
  });
  it('steigert Läufe vorsichtig und nennt ohne Ausgangswert kein Tempo', () => {
    const lauf = (tageHer: number, distanzKm: number): Lauf => ({ id: `${tageHer}`, datum: plusTage(HEUTE, -tageHer), typ: 'locker', distanzKm, dauerSek: 1, paceSekProKm: 400, test: false });
    expect([startKm([], HEUTE), startKm([lauf(3, 6), lauf(10, 7)], HEUTE)]).toEqual([undefined, 6.5]);
    expect(Math.max(...laufKm(26, 6.5))).toBe(10);
    expect(laufKm(5, 3)).toEqual([3, 3.5, 4, 3, 4.5]);
    expect(grundtempo([], HEUTE)).toBeUndefined();
    expect(laufText({ typ: 'locker', km: 3 })).toBe('3 km, so locker, dass du reden kannst');
  });
  it('versteht Pläne aus älteren Versionen', () => {
    const plan: Plan = { id: 'p', zielIds: [], startdatum: HEUTE, laufzeitWochen: 12, krafttage: [0, 1, 4], lauftage: [6], leichtereWochen: [] };
    expect(wunschVon(plan, mann)).toMatchObject({ haupt: 'haltung', schwerpunkte: ['ruecken', 'beine'], krafttage: [0, 1, 4], ausdauertage: [6] });
    expect(wunschVon({ ...plan, wunsch: { haupt: 'oberkoerper', neben: ['beweglichkeit'], wochen: 8, krafttage: [1, 3], lauftage: [], minuten: 60 } as never }, mann)).toMatchObject({ haupt: 'muskelaufbau', schwerpunkte: ['brust', 'schultern'], beweglich: true, minuten: 60, krafttage: [1, 3] });
  });
  it('misst den Umfang gegen Ziel und Erfahrung', () => {
    expect(bilanz([], alle, 'muskelaufbau', 'mittel')[0]).toMatchObject({ saetze: 0, von: 10, bis: SCHWELLEN.wochensaetze.hoechstens.mittel, stand: 'wenig' });
    const brust = bilanz([{ uebungen: [{ uebungId: 'bankdruecken', saetze: 10, von: 8, bis: 10 }] }], alle, 'muskelaufbau', 'mittel').find((b) => b.muskel === 'Brust')!;
    expect(brust.stand).toBe('gut');
  });
});
