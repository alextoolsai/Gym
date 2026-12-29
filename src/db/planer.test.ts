import 'fake-indexeddb/auto';
import { beforeEach, expect, it } from 'vitest';
import { UEBUNGEN } from '../daten/katalog';
import { plusTage } from '../regeln/datum';
import { vorgabeWunsch, wochenVorlage } from '../regeln/planer';
import type { Profil } from '../regeln/profil';
import { planAm, planEnde } from '../regeln/prognose';
import { GymDatenbank } from './db';
import { entferneZiel, setzeZiel, sitzungenVon, uebernimmPlan } from './planer';
import { erstelleSicherung, leseSicherung, spieleEin } from './sicherung';
import { beendeWorkout, legeUebungenAn, speichereSatz, startePlan, starteWorkout, trageAusfallEin } from './training';

let db: GymDatenbank, nr = 0;
beforeEach(async () => { db = new GymDatenbank(`planer-${nr++}`); await legeUebungenAn(db); });
const alle = new Map(UEBUNGEN.map((u) => [u.id, u])), HEUTE = '2027-01-20', MONTAG = '2027-01-25';
const profil: Profil = { erfahrung: 'mittel', beschwerden: ['knie'] }, WUNSCH = { ...vorgabeWunsch('haltung', profil), krafttage: [0, 1, 4], ausdauertage: [6] };
const neu = (montag = MONTAG) => uebernimmPlan(db, { wunsch: WUNSCH, woche: wochenVorlage(WUNSCH, profil, alle), montag, heute: HEUTE, profil, tempo: 360 });

it('ersetzt nur die Zukunft und lässt Trainiertes und alte Wochen stehen', async () => {
  await startePlan(db, '2027-01-04', new Date(2027, 0, 4, 8));
  const alt = (await db.plaene.toArray())[0]!, vorher = await db.planeinheiten.toArray();
  const erste = vorher.find((e) => e.datum === '2027-01-04')!, vorgezogen = vorher.find((e) => e.datum === '2027-01-26')!, urlaub = vorher.find((e) => e.datum === '2027-02-01')!;
  for (const e of [erste, vorgezogen]) {
    const w = await starteWorkout(db, e, new Date(2027, 0, 5, 9));
    await speichereSatz(db, w, 'latzug', { gewichtKg: 50, wiederholungen: 10 }, 60, new Date(2027, 0, 5, 9));
    await beendeWorkout(db, w, new Date(2027, 0, 5, 10));
  }
  await trageAusfallEin(db, [urlaub.id], 'beruflich', '', new Date(2027, 0, 20));
  await neu();
  const plaene = await db.plaene.toArray(), einheiten = await db.planeinheiten.toArray();
  expect(plaene).toHaveLength(2);
  expect(planEnde(plaene.find((p) => p.id === alt.id)!)).toBe(plusTage(MONTAG, -1));
  expect(planAm(plaene, HEUTE)!.id).toBe(alt.id);
  const dazu = planAm(plaene, MONTAG)!;
  expect(dazu).toMatchObject({ laufzeitWochen: 12, wunsch: WUNSCH });
  expect(dazu.zielIds).toHaveLength(1);
  expect(einheiten.filter((e) => e.datum < MONTAG)).toEqual(vorher.filter((e) => e.datum < MONTAG));
  // Das vorgezogene Training behält seine Einheit.
  expect(einheiten.find((e) => e.id === vorgezogen.id)?.planId).toBe(dazu.id);
  expect(einheiten.filter((e) => e.datum >= MONTAG)).toHaveLength(49);
  expect(einheiten.find((e) => e.datum === '2027-02-01')?.ausfall?.grund).toBe('beruflich');
  expect(await db.saetze.count()).toBe(2);
});

it('löst einen noch nicht begonnenen Plan ganz ab und schließt an den letzten an', async () => {
  await neu(); await neu();
  expect(await db.plaene.count()).toBe(1);
  await neu(plusTage(MONTAG, 84));
  expect((await db.plaene.toArray()).map((p) => p.laufzeitWochen)).toEqual([12, 12]);
  expect(await db.planeinheiten.count()).toBe(96);
});

it('speichert ein Ziel je Übung, auch in der Sicherung', async () => {
  await setzeZiel(db, 'kniebeuge', 'Kniebeuge', 80, 100);
  await setzeZiel(db, 'kniebeuge', 'Kniebeuge', 80, 110);
  await neu();
  const s = leseSicherung(JSON.stringify(await erstelleSicherung(db, new Date())));
  await entferneZiel(db, 'kniebeuge');
  expect(await db.ziele.count()).toBe(1);
  await spieleEin(db, s);
  expect((await db.ziele.get('uebung-kniebeuge'))?.zielwert).toBe(110);
  expect((await db.plaene.toArray())[0]!.wunsch).toEqual(WUNSCH);
  expect(await sitzungenVon(db, 'kniebeuge')).toEqual([]);
});
