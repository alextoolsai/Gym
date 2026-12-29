import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { GymDatenbank } from './db';
import { aktiverPlan, beendeWorkout, legeUebungenAn, planeinheiten, speichereSatz, startePlan, starteWorkout, verschiebe } from './training';
import { richteJahreswechselEin } from './uebergang';

let db: GymDatenbank;
let nr = 0;
const DI = new Date(2026, 11, 29, 22);
beforeEach(async () => { db = new GymDatenbank(`j${++nr}`); await legeUebungenAn(db); });
afterEach(() => db.delete());
const kurz = async (bis = '2027-01-05') => (await planeinheiten(db, (await aktiverPlan(db))!.id)).filter((e) => e.datum <= bis).map((e) => `${e.datum} ${e.titel}`);
const SOLL = ['2026-12-30 Beine schwer', '2026-12-31 Rücken und Bizeps', '2027-01-03 Langer Lauf', '2027-01-04 Rücken und Haltung', '2027-01-05 Beine schwer'];

it.each([['ohne Plan', undefined], ['Plan ab dieser Woche', '2026-12-28'], ['Plan ab nächster Woche', '2027-01-04']])('%s: gleicher Ablauf', async (_n, montag) => {
  if (montag) await startePlan(db, montag, DI);
  await Promise.all([richteJahreswechselEin(db, DI), richteJahreswechselEin(db, DI)]);
  expect(await kurz()).toEqual(SOLL);
  expect((await aktiverPlan(db))!.startdatum).toBe('2026-12-28');
  expect(await db.plaene.count()).toBe(1);
  const alle = await planeinheiten(db, (await aktiverPlan(db))!.id);
  expect(alle.at(-1)).toMatchObject({ woche: 12, titel: 'Halbmarathon-Test', datum: '2027-03-21' });
  for (const u of alle.flatMap((e) => e.uebungen)) expect(await db.uebungen.get(u.uebungId)).toBeDefined();
});

it('behält Trainiertes und spätere Verschiebungen', async () => {
  await startePlan(db, '2026-12-28', DI);
  const e = await planeinheiten(db, (await aktiverPlan(db))!.id);
  const w = await starteWorkout(db, e[0]!, DI);
  await speichereSatz(db, w, 'kniebeuge', { gewichtKg: 70, wiederholungen: 6 }, 90, DI);
  await beendeWorkout(db, w, DI);
  const spaeter = e.find((x) => x.datum === '2027-01-05')!;
  await verschiebe(db, spaeter.id, '2027-01-09');
  const vorher = [await db.workouts.toArray(), await db.saetze.toArray()];
  await richteJahreswechselEin(db, DI);
  expect([await db.workouts.toArray(), await db.saetze.toArray()]).toEqual(vorher);
  expect((await kurz())[0]).toBe('2026-12-29 Beine schwer');
  expect((await db.planeinheiten.get(spaeter.id))!.datum).toBe('2027-01-09');
});

it('läuft nur einmal und nicht mehr 2027', async () => {
  await richteJahreswechselEin(db, new Date(2027, 0, 1, 9));
  expect(await db.plaene.count()).toBe(0);
  await richteJahreswechselEin(db, DI);
  const beine = (await planeinheiten(db, (await aktiverPlan(db))!.id))[0]!;
  await verschiebe(db, beine.id, '2027-01-01');
  await richteJahreswechselEin(db, DI);
  expect((await db.planeinheiten.get(beine.id))!.datum).toBe('2027-01-01');
});
