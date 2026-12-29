import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { GymDatenbank } from './db';
import { aktiverPlan, beendeWorkout, legeUebungenAn, planeinheiten, speichereLauf, speichereSatz, startePlan, starteWorkout, verschiebe } from './training';
import { richteEinenLaufEin, richteJahreswechselEin, richteProfilEin, richteRueckenstartEin } from './uebergang';

let db: GymDatenbank;
let nr = 0;
const DI = new Date(2026, 11, 29, 22);
beforeEach(async () => { db = new GymDatenbank(`j${++nr}`); await legeUebungenAn(db); });
afterEach(() => db.delete());
const kurz = async (bis = '2027-01-05') => (await planeinheiten(db, (await aktiverPlan(db))!.id)).filter((e) => e.datum <= bis).map((e) => `${e.datum} ${e.titel}`);
const SOLL = ['2026-12-30 Beine schwer', '2026-12-31 Rücken und Bizeps', '2027-01-03 Lockerer Lauf', '2027-01-04 Rücken und Haltung', '2027-01-05 Beine schwer'];

it.each([['Plan ab dieser Woche', '2026-12-28'], ['Plan ab nächster Woche', '2027-01-04']])('%s: gleicher Ablauf', async (_n, montag) => {
  await startePlan(db, montag, DI);
  await Promise.all([richteJahreswechselEin(db, DI), richteJahreswechselEin(db, DI)]);
  expect(await kurz()).toEqual(SOLL);
  expect((await aktiverPlan(db))!.startdatum).toBe('2026-12-28');
  expect(await db.plaene.count()).toBe(1);
  const alle = await planeinheiten(db, (await aktiverPlan(db))!.id);
  expect(alle.at(-1)).toMatchObject({ woche: 12, titel: 'Lockerer Lauf', datum: '2027-03-21' });
  for (const u of alle.flatMap((e) => e.uebungen)) expect(await db.uebungen.get(u.uebungId)).toBeDefined();
});

it('behält Trainiertes und spätere Verschiebungen', async () => {
  await startePlan(db, '2026-12-28', DI);
  const e = await planeinheiten(db, (await aktiverPlan(db))!.id);
  const w = await starteWorkout(db, e[0]!, DI);
  await speichereSatz(db, w, 'kniebeuge', { gewichtKg: 70, wiederholungen: 6 }, 90, DI);
  await beendeWorkout(db, w, DI);
  const spaeter = e.find((x) => x.datum === '2027-01-05')!;
  await verschiebe(db, spaeter.id, '2027-01-09', '2026-12-29');
  const vorher = [await db.workouts.toArray(), await db.saetze.toArray()];
  await richteJahreswechselEin(db, DI);
  expect([await db.workouts.toArray(), await db.saetze.toArray()]).toEqual(vorher);
  expect((await kurz())[0]).toBe('2026-12-29 Beine schwer');
  expect((await db.planeinheiten.get(spaeter.id))!.datum).toBe('2027-01-09');
});

it('läuft nur einmal und nicht mehr 2027', async () => {
  await richteJahreswechselEin(db, new Date(2027, 0, 1, 9));
  expect(await db.plaene.count()).toBe(0);
  await startePlan(db, '2026-12-28', DI);
  await richteJahreswechselEin(db, DI);
  const beine = (await planeinheiten(db, (await aktiverPlan(db))!.id))[0]!;
  await verschiebe(db, beine.id, '2027-01-01', '2026-12-29');
  await richteJahreswechselEin(db, DI);
  expect((await db.planeinheiten.get(beine.id))!.datum).toBe('2027-01-01');
});

it('legt am 2. Januar einmalig ein Rückentraining an', async () => {
  await startePlan(db, '2026-12-28', DI);
  await richteJahreswechselEin(db, DI);
  await richteRueckenstartEin(db, new Date(2026, 11, 30, 9));
  await richteRueckenstartEin(db, new Date(2026, 11, 30, 9));
  expect((await kurz('2027-01-04'))).toEqual(['2026-12-30 Beine schwer', '2026-12-31 Rücken und Bizeps', '2027-01-02 Rücken und Haltung', '2027-01-03 Lockerer Lauf', '2027-01-04 Rücken und Haltung']);
});
it('legt ohne Plan oder nach dem 2. Januar nichts an', async () => {
  await richteRueckenstartEin(db, DI);
  expect(await db.planeinheiten.count()).toBe(0);
  await startePlan(db, '2026-12-28', DI);
  const n = await db.planeinheiten.count();
  await richteRueckenstartEin(db, new Date(2027, 0, 3));
  expect(await db.planeinheiten.count()).toBe(n);
});

it('macht aus zwei Läufen pro Woche einen lockeren', async () => {
  await startePlan(db, '2026-12-28', DI);
  const id = (await aktiverPlan(db))!.id;
  // So sah der Plan vor der Umstellung aus.
  const alt = (woche: number, tag: number, datum: string, km: number) => ({ id: `${id}-w${woche}-t${tag}`, planId: id, woche, tag, datum, typ: 'lauf' as const, titel: 'Alt', uebungen: [], optional: false, leichter: false, lauf: { typ: 'tempo' as const, km } });
  await db.planeinheiten.bulkPut([alt(1, 3, '2026-12-31', 4), alt(1, 6, '2027-01-02', 10), alt(2, 3, '2027-01-07', 6), alt(2, 6, '2027-01-10', 12)]);
  await db.planeinheiten.delete(`${id}-w12-t1`);
  await speichereLauf(db, { datum: '2026-12-31', typ: 'intervalle', distanzKm: 4, dauerSek: 1400, planeinheitId: `${id}-w1-t3` });
  await richteEinenLaufEin(db);
  const laeufe = (await planeinheiten(db, id)).filter((e) => e.lauf);
  expect(laeufe.slice(0, 3).map((e) => [e.datum, e.titel, e.lauf!.km])).toEqual([['2026-12-31', 'Alt', 4], ['2027-01-02', 'Lockerer Lauf', 3], ['2027-01-10', 'Lockerer Lauf', 3.5]]);
  expect(laeufe).toHaveLength(13);
  expect(await db.planeinheiten.get(`${id}-w12-t1`)).toMatchObject({ titel: 'Beine schwer', leichter: true });
  expect(await db.laeufe.count()).toBe(1);
});

it('lässt ein neues Gerät leer, auch später', async () => {
  await richteJahreswechselEin(db, DI); await richteRueckenstartEin(db, DI); await richteEinenLaufEin(db); await richteProfilEin(db);
  expect([await db.plaene.count(), await db.planeinheiten.count()]).toEqual([0, 0]);
  expect(await db.einstellungen.get('ausgangslauf')).toBeUndefined();
  expect(await db.einstellungen.get('beschwerden')).toBeUndefined();
  // Der erste eigene Plan ändert daran nichts mehr.
  await startePlan(db, '2026-12-28', DI);
  const vorher = await db.planeinheiten.toArray();
  await richteJahreswechselEin(db, DI); await richteEinenLaufEin(db); await richteProfilEin(db);
  expect(await db.planeinheiten.toArray()).toEqual(vorher);
  expect(await db.einstellungen.get('beschwerden')).toBeUndefined();
});
it('übernimmt Halbmarathon und Knie auf dem bisherigen Gerät einmalig ins Profil', async () => {
  await startePlan(db, '2026-12-28', DI);
  await richteProfilEin(db);
  expect((await db.einstellungen.get('ausgangslauf'))?.wert).toEqual({ km: 21.0975, sek: 7595 });
  expect((await db.einstellungen.get('beschwerden'))?.wert).toEqual(['knie']);
  await db.einstellungen.put({ id: 'beschwerden', wert: [] });
  await richteProfilEin(db);
  expect((await db.einstellungen.get('beschwerden'))?.wert).toEqual([]);
});
