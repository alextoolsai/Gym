import { expect, it } from 'vitest';
import { UEBUNGEN } from '../daten/katalog';
import type { Lauf, Planeinheit, Planwunsch, Satz, Workout } from '../db/typen';
import { sitzungen } from './analyse';
import { plusTage } from './datum';
import { vorgabeWunsch } from './planer';
import { fazit, grenzen, hatInhalt, naechsterSchritt, rueckblick, type Quelle } from './rueckblick';
import { pruefpunkte, zielstand } from './zielstand';

const alle = new Map(UEBUNGEN.map((u) => [u.id, u])), HEUTE = '2027-03-10';
const workout = (datum: string, id = datum): Workout => ({ id, datum, begonnenAm: `${datum}T18:00:00.000Z`, beendetAm: `${datum}T19:00:00.000Z`, status: 'abgeschlossen', unterwegs: false, leichtereWoche: false, titel: 'A', uebungen: [], position: 0 });
const saetze = (workoutId: string, kg: number, n = 3): Satz[] => Array.from({ length: n }, (_, i) => ({ id: `${workoutId}-${i}`, workoutId, uebungId: 'bankdruecken', nummer: i + 1, gewichtKg: kg, wiederholungen: 8, gespeichertAm: '' }));
const einheit = (datum: string, mehr: Partial<Planeinheit> = {}): Planeinheit => ({ id: `e${datum}`, planId: 'p', woche: 1, tag: 0, datum, typ: 'kraft', titel: 'A', uebungen: [], optional: false, leichter: false, ...mehr });
function quelle(l: [string, number][], x: Partial<Quelle> = {}): Quelle {
  const w = l.map(([d]) => workout(d));
  return { workouts: w, laeufe: [], sitzungen: sitzungen(w, l.flatMap(([d, kg]) => saetze(d, kg))), uebungen: alle, gewicht: () => 80, messwerte: [], einheiten: [], erledigt: new Set(), ...x };
}

it('kennt Wochen und Monate, auch über den Jahreswechsel', () => {
  expect(grenzen('woche', HEUTE, 1)).toEqual({ von: '2027-03-01', bis: '2027-03-07' });
  expect(grenzen('monat', HEUTE, 1)).toEqual({ von: '2027-02-01', bis: '2027-02-28' });
  expect(grenzen('monat', '2027-01-02', 1)).toEqual({ von: '2026-12-01', bis: '2026-12-31' });
});
it('zählt Einheiten, Zeit, Bestwerte und Veränderung', () => {
  const lauf: Lauf = { id: 'l', datum: '2027-03-07', typ: 'locker', distanzKm: 3, dauerSek: 1260, paceSekProKm: 420, test: false };
  const r = rueckblick(quelle([['2027-02-09', 60], ['2027-02-16', 60], ['2027-02-23', 60], ['2027-03-02', 65]], {
    laeufe: [lauf], einheiten: [einheit('2027-03-02'), einheit('2027-03-04', { ausfall: { grund: 'beruflich', eingetragenAm: '' } }), einheit('2027-03-05', { ausfall: { grund: 'krank', eingetragenAm: '' } })], erledigt: new Set(['e2027-03-02']),
    messwerte: [{ art: 'gewicht', datum: '2027-02-20', wert: 82 }, { art: 'gewicht', datum: '2027-03-06', wert: 81.5 }],
  }), grenzen('woche', HEUTE, 1), HEUTE);
  expect(r).toMatchObject({ trainings: 1, laeufe: 1, faellig: 2, erledigt: 1, minuten: 81, saetze: 3, km: 3, laeuft: false, gewicht: { start: 82, ende: 81.5 }, ausfaelle: [{ grund: 'beruflich', anzahl: 1 }, { grund: 'krank', anzahl: 1 }] });
  expect(r.rekorde.map((x) => x.uebung.id)).toEqual(['bankdruecken']);
  expect(r.besser[0]!.prozent).toBeCloseTo(8.33, 1);
  expect(fazit(r)).toBe('1 neuer Bestwert');
  expect(naechsterSchritt(r)).toContain('Zeit war knapp');
});
it('urteilt nicht ohne genug Vergleich', () => {
  const r = rueckblick(quelle([['2027-02-23', 60], ['2027-03-02', 50]]), grenzen('woche', HEUTE, 1), HEUTE);
  expect(r).toMatchObject({ verglichen: 0, rekorde: [], schwaecher: [] });
  expect(naechsterSchritt(r)).toBeUndefined();
  expect(hatInhalt(rueckblick(quelle([]), grenzen('woche', HEUTE, 1), HEUTE))).toBe(false);
});

const wunsch = (x: Partial<Planwunsch>): Planwunsch => ({ ...vorgabeWunsch('definition', { erfahrung: 'mittel', beschwerden: [] }), ...x });
const stand = (heute: string, messwerte: { art: string; datum: string; wert: number }[]) => zielstand({ wunsch: wunsch({ ziel: { art: 'gewicht', start: 80, wert: 76 } }), start: '2027-01-04', ende: '2027-03-28', heute, zeilen: [], messwerte, laeufe: [] })!;
it('vergleicht das Ziel mit dem Zeitplan, aber erst mit Daten', () => {
  const g = (datum: string, wert: number) => ({ art: 'gewicht', datum, wert });
  expect(stand('2027-02-15', []).stand).toBe('offen');
  expect(stand('2027-01-10', [g('2027-01-05', 80), g('2027-01-09', 79)]).stand).toBe('offen');
  expect(stand('2027-02-15', [g('2027-02-08', 78), g('2027-02-14', 77.8)]).stand).toBe('imPlan');
  expect(stand('2027-02-15', [g('2027-02-08', 80), g('2027-02-14', 79.8)]).stand).toBe('zurueck');
  expect(stand('2027-02-15', [g('2027-02-08', 76), g('2027-02-14', 75.8)]).stand).toBe('erreicht');
});
it('prüft je Ziel andere Punkte', () => {
  const basis = { erfahrung: 'mittel' as const, start: plusTage(HEUTE, -30), heute: HEUTE, uebungen: alle, sitzungen: new Map(), laeufe: [], bewegt: { laufMinuten: 20, krafttage: 2 } };
  const punkte = (haupt: Planwunsch['haupt'], urteil: 'stabil' | 'besser' = 'stabil', gewicht: [number, number] = [80, 80]) => pruefpunkte({ ...basis, wunsch: wunsch({ haupt }), ganz: { einheiten: 6, mitTrend: 3, trend: { prozent: 0, urteil } }, messwerte: [{ art: 'gewicht', datum: plusTage(HEUTE, -28), wert: gewicht[0] }, { art: 'gewicht', datum: HEUTE, wert: gewicht[1] }] });
  expect(punkte('definition').find((x) => x.name === 'Kraft')!.stand).toBe('gut');
  expect(punkte('kraft').find((x) => x.name === 'Kraft')!.stand).toBe('wenig');
  expect(punkte('definition', 'stabil', [80, 78]).find((x) => x.name === 'Körpergewicht')).toMatchObject({ stand: 'gut' });
  expect(punkte('definition', 'stabil', [80, 74]).find((x) => x.name === 'Körpergewicht')!.text).toContain('Zu schnell');
  expect(punkte('haltung').map((x) => x.name)).toEqual(['Ziehen zu Drücken', 'Kraft']);
  expect(punkte('fitness').map((x) => x.stand)).toEqual(['wenig', 'wenig', 'gut']);
  // In der ersten Planwoche gibt es keinen Tadel für fehlende Tage.
  expect(pruefpunkte({ ...basis, start: plusTage(HEUTE, -2), wunsch: wunsch({ haupt: 'fitness' }), ganz: { einheiten: 0, mitTrend: 0 }, messwerte: [], bewegt: { laufMinuten: 0, krafttage: 0 } }).map((x) => x.stand)).toEqual(['offen', 'offen', 'offen']);
});
