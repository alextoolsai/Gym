import 'fake-indexeddb/auto';
import { beforeEach, expect, it } from 'vitest';
import { neueId } from '../regeln/planer';
import { GymDatenbank } from './db';
import { aendereEinheit, leseWoche, speichereWoche, stelleWocheHer } from './planung';
import { aktiverPlan, beendeWorkout, legeUebungenAn, speichereSatz, startePlan, starteWorkout, trageAusfallEin } from './training';
import type { Plan, Planeinheit } from './typen';

let db: GymDatenbank, nr = 0, plan: Plan;
const HEUTE = '2027-01-13';
const alle = async () => (await db.planeinheiten.toArray()).sort((a, b) => a.id.localeCompare(b.id));
const lies = async () => (await leseWoche(db, plan, HEUTE)).woche;
const beine = async () => (await db.planeinheiten.toArray()).filter((e) => e.titel.startsWith('Beine')).sort((a, b) => a.datum.localeCompare(b.datum));
beforeEach(async () => {
  db = new GymDatenbank(`woche-${nr++}`);
  await legeUebungenAn(db);
  await startePlan(db, '2027-01-04', new Date(2027, 0, 4, 8));
  plan = (await aktiverPlan(db))!;
});

it('leitet die normale Woche ab, ohne leichtere Wochen und Einzelnes', async () => {
  expect((await lies()).map((v) => [v.tag, v.titel, v.optional])).toEqual([[0, 'Rücken und Haltung', false], [1, 'Beine schwer', false], [2, 'Schultern, Arme, Rumpf', true], [4, 'Ganzkörper', false], [6, 'Lockerer Lauf', false]]);
  const e = (await beine())[3]!;
  await aendereEinheit(db, e.id, { uebungen: [{ uebungId: 'beinpresse', saetze: 9, von: 1, bis: 2 }] }, false, HEUTE);
  expect((await lies())[1]!.uebungen[0]!.uebungId).not.toBe('beinpresse');
});

it('ändert Übungen, Sätze, Namen und Tag für alle kommenden Wochen und sonst nichts', async () => {
  const start = await alle(), b = await beine(), [vergangen, , eigene, leichte] = b as [Planeinheit, Planeinheit, Planeinheit, Planeinheit];
  await trageAusfallEin(db, [vergangen.id], 'krank', '', new Date(2027, 0, 5));
  const erledigt = b[4]!, w = await starteWorkout(db, erledigt, new Date(2027, 0, 13, 9));
  await speichereSatz(db, w, 'beinpresse', { gewichtKg: 90, wiederholungen: 8 }, 60, new Date(2027, 0, 13, 9));
  await beendeWorkout(db, w, new Date(2027, 0, 13, 10));
  await aendereEinheit(db, eigene.id, { uebungen: [{ uebungId: 'beinpresse', saetze: 9, von: 1, bis: 2 }] }, false, HEUTE);
  const woche = await lies(), v = woche.find((x) => x.titel === 'Beine schwer')!;
  await speichereWoche(db, plan, woche.map((x) => (x === v ? { ...x, titel: 'Beine neu', tag: 3, uebungen: [{ uebungId: 'beinpresse', saetze: 5, von: 6, bis: 8, pauseSek: 150 }, ...x.uebungen.slice(1)] } : x)), HEUTE);
  const nach = new Map((await alle()).map((e) => [e.id, e]));
  expect(nach.get(vergangen.id)).toMatchObject({ datum: vergangen.datum, titel: 'Beine schwer', uebungen: vergangen.uebungen });
  expect(nach.get(erledigt.id)).toMatchObject({ datum: erledigt.datum, titel: 'Beine schwer', uebungen: erledigt.uebungen });
  // Einmalig Angepasstes behält seinen Inhalt, zieht aber mit um.
  expect(nach.get(eigene.id)).toMatchObject({ titel: 'Beine schwer', datum: '2027-01-21', uebungen: [{ uebungId: 'beinpresse', saetze: 9 }] });
  expect(nach.get(leichte.id)).toMatchObject({ titel: 'Beine neu', datum: '2027-01-28', uebungen: [{ uebungId: 'beinpresse', saetze: 3, pauseSek: 150 }, ...leichte.uebungen.slice(1)] });
  expect(nach.get(b[5]!.id)).toMatchObject({ titel: 'Beine neu', uebungen: [{ saetze: 5 }, ...b[5]!.uebungen.slice(1)] });
  expect(nach.size).toBe(start.length);
  for (const e of start.filter((x) => !x.titel.startsWith('Beine'))) expect(nach.get(e.id)).toEqual(e);
  expect((await lies()).find((x) => x.titel === 'Beine neu')).toMatchObject({ id: v.id, tag: 3 });
  expect((await db.plaene.get(plan.id))!.krafttage).toEqual([0, 2, 3, 4]);
});

it('nimmt Einheiten heraus, legt neue an und macht alles rückgängig', async () => {
  await trageAusfallEin(db, [(await beine())[6]!.id], 'beruflich', '', new Date(2027, 0, 13));
  const vorher = await alle(), woche = await lies(), id = neueId();
  const stand = await speichereWoche(db, plan, [...woche.filter((v) => v.titel !== 'Beine schwer').map((v) => (v.lauf ? { ...v, lauf: { ...v.lauf, km: v.lauf.km + 1 } } : v)), { id, tag: 5, titel: 'Arme', optional: false, uebungen: [{ uebungId: 'bizeps-kabel', saetze: 5, von: 8, bis: 12 }] }], HEUTE);
  const nach = await alle(), neu = nach.filter((e) => e.vorlage === id).sort((a, b) => a.datum.localeCompare(b.datum));
  // Vergangenes und Ausfälle bleiben stehen.
  expect((await beine()).map((e) => e.datum)).toEqual(['2027-01-05', '2027-01-12', '2027-02-16']);
  expect(neu.map((e) => e.datum).slice(0, 2)).toEqual(['2027-01-16', '2027-01-23']);
  expect(neu).toHaveLength(11);
  expect(neu.find((e) => e.leichter)!.uebungen[0]!.saetze).toBe(3);
  const km = (l: Planeinheit[]) => l.filter((e) => e.lauf && e.datum >= HEUTE).sort((a, b) => a.datum.localeCompare(b.datum)).map((e) => e.lauf!.km);
  expect(km(nach)).toEqual(km(vorher).map((n) => n + 1));
  await stelleWocheHer(db, plan, stand, HEUTE);
  expect(await alle()).toEqual(vorher);
});
it('ändert nichts, wenn nichts geändert wurde', async () => {
  const vorher = await alle();
  await speichereWoche(db, plan, await lies(), HEUTE);
  expect(await alle()).toEqual(vorher);
});
