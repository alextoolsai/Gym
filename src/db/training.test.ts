import { KRAFT } from '../daten/plan';
import { STARTUEBUNGEN } from '../daten/uebungen';
import { UEBUNGEN } from '../daten/katalog';
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { GymDatenbank } from './db';
import { erstelleSicherung, leseSicherung, spieleEin } from './sicherung';
import {
  aendereSatz, aktiverPlan, beendeWorkout, erledigteEinheiten, laufendesWorkout, legeUebungenAn, letzteSaetze, loescheSatz, loescheWorkout,
  nimmAusfallZurueck, nimmPlanZurueck, planeinheiten, saetzeVon, speichereLauf, speichereSatz, startePlan, starteWorkout, trageAusfallEin, verschiebe,
} from './training';

let db: GymDatenbank;
let nr = 0;
const DI = new Date(2026, 11, 29, 18);
beforeEach(async () => { db = new GymDatenbank(`t${++nr}`); await legeUebungenAn(db); await startePlan(db, '2026-12-28', DI); });
afterEach(() => db.delete());
const alle = async () => planeinheiten(db, (await aktiverPlan(db))!.id);

it('ergänzt die große Liste, ohne deine Einstellungen zu ändern', async () => {
  // Stand vor der großen Liste: 20 Übungen, eine davon angepasst.
  await db.uebungen.clear();
  await db.uebungen.bulkAdd(STARTUEBUNGEN);
  await db.uebungen.update('latzug', { abstufungKg: 1.25, geraetetyp: 'kurzhantel' });
  await legeUebungenAn(db);
  await legeUebungenAn(db);
  expect(await db.uebungen.count()).toBe(UEBUNGEN.length);
  expect(await db.uebungen.get('latzug')).toMatchObject({ abstufungKg: 1.25, geraetetyp: 'kurzhantel', alternativeUnterwegsId: 'latziehen-bauchlage' });
});

it('startet unterwegs ohne Geräte und lässt den Plan unverändert', async () => {
  await legeUebungenAn(db);
  const e = { id: 'e', planId: 'p', woche: 1, tag: 1, typ: 'kraft' as const, titel: 'B', uebungen: KRAFT[1]!.uebungen, datum: '2027-01-05', optional: false, leichter: false };
  await db.planeinheiten.add(e);
  const w = (await db.workouts.get(await starteWorkout(db, e, new Date(2027, 0, 5, 9), true)))!;
  expect(w.unterwegs).toBe(true);
  expect(w.uebungen[0]).toMatchObject({ uebungId: 'split-squat-ohne', saetze: 3 });
  expect((await db.planeinheiten.get('e'))!.uebungen).toEqual(KRAFT[1]!.uebungen);
});

it('legt keinen zweiten Plan an', async () => {
  await startePlan(db, '2027-01-04', DI);
  expect(await db.plaene.count()).toBe(1);
});

it('speichert ein komplettes Workout und kennt es beim nächsten Mal', async () => {
  const e = (await alle())[0]!;
  const id = await starteWorkout(db, e, DI);
  expect(await starteWorkout(db, (await alle())[1]!, DI)).toBe(id);
  for (const v of e.uebungen) for (let i = 0; i < v.saetze; i++) await speichereSatz(db, id, v.uebungId, { gewichtKg: 60 + i, wiederholungen: 8 }, 90, DI);
  expect((await laufendesWorkout(db))!.pauseBis).toBe(new Date(DI.getTime() + 90_000).toISOString());
  expect(await letzteSaetze(db, 'kniebeuge')).toBeUndefined();
  await beendeWorkout(db, id, DI);
  expect(await laufendesWorkout(db)).toBeUndefined();
  expect(await saetzeVon(db, id)).toHaveLength(14);
  expect((await letzteSaetze(db, 'kniebeuge'))!.saetze.map((s) => s.gewichtKg)).toEqual([60, 61, 62]);
  expect(await erledigteEinheiten(db)).toEqual(new Set([e.id]));
});

it('ändert und löscht einzelne Sätze', async () => {
  const id = await starteWorkout(db, (await alle())[0]!, DI);
  for (const kg of [50, 60, 70]) await speichereSatz(db, id, 'kniebeuge', { gewichtKg: kg, wiederholungen: 8, reserve: 2 }, 90, DI);
  const [a, b] = await saetzeVon(db, id);
  await aendereSatz(db, b!.id, { gewichtKg: 61.7, wiederholungen: 7 });
  await loescheSatz(db, a!.id);
  const rest = await saetzeVon(db, id);
  expect(rest.map((s) => [s.nummer, s.gewichtKg, s.reserve])).toEqual([[1, 61.7, undefined], [2, 70, 2]]);
  await loescheWorkout(db, id);
  expect(await db.saetze.count()).toBe(0);
});

it('verschiebt Einheiten und tauscht belegte Tage', async () => {
  const [di, mi] = await alle();
  await verschiebe(db, di!.id, '2027-01-02', '2026-12-29');
  expect((await db.planeinheiten.get(di!.id))!.datum).toBe('2027-01-02');
  await verschiebe(db, di!.id, mi!.datum, '2026-12-29');
  expect((await db.planeinheiten.get(mi!.id))!.datum).toBe('2027-01-02');
  await verschiebe(db, di!.id, '2027-01-05', '2026-12-29');
  expect((await db.planeinheiten.get(di!.id))!.datum).toBe(mi!.datum);
});

it('nimmt einen Plan nur zurück, solange nichts trainiert ist', async () => {
  const plan = (await aktiverPlan(db))!;
  const lauf = (await alle()).find((e) => e.lauf)!;
  await speichereLauf(db, { datum: lauf.datum, typ: 'intervalle', distanzKm: 4, dauerSek: 1320, planeinheitId: lauf.id });
  expect((await db.laeufe.toArray())[0]).toMatchObject({ paceSekProKm: 330, test: false });
  expect(await nimmPlanZurueck(db, plan.id)).toBe(false);
  await db.laeufe.clear();
  expect(await nimmPlanZurueck(db, plan.id)).toBe(true);
  expect(await db.planeinheiten.count()).toBe(0);
});

it('sichert Plan, Workout und Sätze vollständig', async () => {
  const id = await starteWorkout(db, (await alle())[0]!, DI);
  await speichereSatz(db, id, 'kniebeuge', { gewichtKg: 61.7, wiederholungen: 8 }, 90, DI);
  const datei = JSON.stringify(await erstelleSicherung(db, DI));
  const vorher = [await db.workouts.toArray(), await db.saetze.toArray(), await db.planeinheiten.toArray()];
  await loescheWorkout(db, id);
  await spieleEin(db, leseSicherung(datei));
  expect([await db.workouts.toArray(), await db.saetze.toArray(), await db.planeinheiten.toArray()]).toEqual(vorher);
});

it('holt Verpasstes in der laufenden Woche nach, ohne anderes zu verdrängen', async () => {
  const di = (await alle())[0]!, ziel = (await alle()).find((e) => e.datum === '2027-01-04')!;
  await verschiebe(db, di.id, '2026-12-30', '2027-01-04');
  expect((await db.planeinheiten.get(di.id))!.datum).toBe('2026-12-29');
  await verschiebe(db, di.id, '2027-01-04', '2027-01-04');
  expect((await db.planeinheiten.get(di.id))!.datum).toBe('2027-01-04');
  expect((await db.planeinheiten.get(ziel.id))!.datum).toBe('2027-01-04');
});

it('trägt Ausfälle nur mit Grund ein, schützt Erledigtes und sichert den Grund mit', async () => {
  const [a, b, c] = await alle();
  await expect(trageAusfallEin(db, [a!.id], 'sonstiges', '  ', DI)).rejects.toThrow();
  const w = await starteWorkout(db, a!, DI);
  await beendeWorkout(db, w, DI);
  await trageAusfallEin(db, [a!.id, b!.id, c!.id], 'krank', ' Grippe ', DI);
  expect((await alle()).slice(0, 3).map((e) => e.ausfall?.notiz)).toEqual([undefined, 'Grippe', 'Grippe']);
  await loescheWorkout(db, w);
  expect(await nimmPlanZurueck(db, (await aktiverPlan(db))!.id)).toBe(false);
  await spieleEin(db, leseSicherung(JSON.stringify(await erstelleSicherung(db, DI))));
  await nimmAusfallZurueck(db, b!.id);
  expect((await alle()).slice(0, 3).map((e) => e.ausfall?.grund)).toEqual([undefined, undefined, 'krank']);
});
