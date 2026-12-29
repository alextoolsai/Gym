import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { KRAFT } from '../daten/plan';
import { STARTUEBUNGEN } from '../daten/uebungen';
import { aendereVorgabe, beinHinweis, schwereBeine, standardVorgabe } from '../regeln/planung';
import { GymDatenbank } from './db';
import { aendereEinheit, legeEinheitAn, streicheAbJetzt, tauscheImWorkout } from './planung';
import { aktiverPlan, beendeWorkout, legeUebungenAn, nimmPlanZurueck, planeinheiten, speichereSatz, startePlan, starteWorkout } from './training';

let db: GymDatenbank;
let nr = 0;
const HEUTE = '2027-01-04', MO = new Date(2027, 0, 4, 9);
beforeEach(async () => { db = new GymDatenbank(`p${++nr}`); await legeUebungenAn(db); await startePlan(db, HEUTE, MO); });
afterEach(() => db.delete());
const plan = async () => (await aktiverPlan(db))!;
const alle = async () => planeinheiten(db, (await plan()).id);
const am = async (datum: string) => (await alle()).filter((e) => e.datum === datum);
const satz = (id: string, saetze = 5) => ({ uebungId: id, saetze, von: 5, bis: 8 });

it('ändert nur dieses Mal, die anderen Wochen bleiben', async () => {
  const e = (await am('2027-01-05'))[0]!;
  await aendereEinheit(db, e.id, { titel: 'Beine ohne Kniebeuge', uebungen: e.uebungen.slice(1) }, false, HEUTE);
  expect((await am('2027-01-05'))[0]).toMatchObject({ titel: 'Beine ohne Kniebeuge', uebungen: e.uebungen.slice(1) });
  expect((await am('2027-01-12'))[0]).toMatchObject({ titel: 'Beine schwer', uebungen: e.uebungen });
  // Auch umbenannt gehört sie weiter zur selben Reihe.
  await aendereEinheit(db, e.id, { uebungen: [satz('beinpresse')] }, true, HEUTE);
  expect((await am('2027-01-12'))[0]).toMatchObject({ titel: 'Beine schwer', uebungen: [satz('beinpresse')] });
});

it('ändert ab jetzt immer, leichtere Wochen mit weniger Sätzen, Vergangenes nie', async () => {
  const alt = (await am('2027-01-05'))[0]!;
  await beendeWorkout(db, await starteWorkout(db, alt, MO), MO);
  const e = (await am('2027-01-12'))[0]!;
  await aendereEinheit(db, e.id, { uebungen: [satz('latzug')], titel: ' Neu ' }, true, '2027-01-12');
  expect((await am('2027-01-05'))[0]).toEqual(alt);
  expect((await am('2027-01-19'))[0]).toMatchObject({ titel: 'Neu', uebungen: [satz('latzug')] });
  expect((await am('2027-01-26'))[0]).toMatchObject({ leichter: true, uebungen: [satz('latzug', 3)] });
  expect((await am('2027-01-11'))[0]!.titel).toBe('Rücken und Haltung');
});

it('verlegt dauerhaft auf einen anderen Wochentag und tauscht dort', async () => {
  const lauf = (await am('2027-01-10'))[0]!, vorher = (await alle()).length;
  await aendereEinheit(db, lauf.id, { tag: 4, km: 2 }, true, HEUTE);
  for (const [fr, so] of [['2027-01-08', '2027-01-10'], ['2027-03-26', '2027-03-28']]) {
    expect((await am(fr!)).map((e) => e.titel)).toEqual(['Lockerer Lauf']);
    expect((await am(so!)).map((e) => e.titel)).toEqual(['Ganzkörper']);
  }
  expect((await alle()).filter((e) => e.lauf).map((e) => e.lauf!.km).slice(0, 4)).toEqual([2, 2.5, 3, 2]);
  expect(await alle()).toHaveLength(vorher);
});

it('legt eigene Einheiten einmalig und wöchentlich an und streicht sie wieder', async () => {
  const neu = { titel: 'Brust', uebungen: [satz('schraegbankdruecken-kurzhantel')], optional: false };
  await legeEinheitAn(db, await plan(), { ...neu, datum: '2027-01-07' }, false);
  await legeEinheitAn(db, await plan(), { ...neu, titel: 'Arme', datum: '2027-01-14' }, true);
  const arme = (await alle()).filter((e) => e.titel === 'Arme');
  expect((await alle()).filter((e) => e.titel === 'Brust')).toHaveLength(1);
  expect(arme.map((e) => e.woche)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  expect(arme[2]!.uebungen[0]!.saetze).toBe(3);
  expect(await nimmPlanZurueck(db, (await plan()).id)).toBe(false);
  await streicheAbJetzt(db, arme[1]!.id);
  expect((await alle()).filter((e) => e.titel === 'Arme').map((e) => e.woche)).toEqual([2]);
  await expect(legeEinheitAn(db, await plan(), { ...neu, titel: ' ', datum: '2027-01-07' }, false)).rejects.toThrow();
  await expect(aendereEinheit(db, arme[0]!.id, { uebungen: [] }, false, HEUTE)).rejects.toThrow();
});

it('tauscht im laufenden Workout nur Übungen ohne Sätze', async () => {
  const e = (await am('2027-01-05'))[0]!, w = await starteWorkout(db, e, MO);
  await speichereSatz(db, w, 'kniebeuge', { gewichtKg: 60, wiederholungen: 6 }, 90, MO);
  expect(await tauscheImWorkout(db, w, 'kniebeuge', satz('hueftheben'))).toBe(false);
  expect(await tauscheImWorkout(db, w, 'beinpresse', satz('wadenheben'))).toBe(false);
  expect(await tauscheImWorkout(db, w, 'beinpresse', satz('hueftheben'))).toBe(true);
  expect((await db.workouts.get(w))!.uebungen.map((v) => v.uebungId)).toEqual(['kniebeuge', 'rumaenisches-kreuzheben', 'hueftheben', 'wadenheben', 'unterarmstuetz']);
  expect((await am('2027-01-05'))[0]!.uebungen).toEqual(e.uebungen);
  // Eine Einheit mit laufendem Workout bleibt, wie sie ist.
  await aendereEinheit(db, e.id, { titel: 'X' }, true, HEUTE);
  expect((await am('2027-01-05'))[0]!.titel).toBe('Beine schwer');
});

it('erkennt schwere Beine am Inhalt und warnt vor einem Lauf am nächsten Tag', async () => {
  const e = await alle(), lauf = e.find((x) => x.lauf)!;
  expect(e.slice(0, 5).map(schwereBeine)).toEqual([false, true, false, false, false]);
  const beine = { ...e[1]!, titel: 'Umbenannt', datum: '2027-01-09' };
  expect(beinHinweis(beine, e)).toContain('Knie');
  expect(beinHinweis(lauf, [beine])).toContain('Knie');
  expect(beinHinweis(e[1]!, e)).toBeUndefined();
});

it('hält Vorgaben gültig', () => {
  const v = { uebungId: 'x', saetze: 1, von: 8, bis: 8 };
  expect(aendereVorgabe(v, 'saetze', -1, 'gewicht').saetze).toBe(1);
  expect(aendereVorgabe(v, 'von', 1, 'gewicht')).toMatchObject({ von: 9, bis: 9 });
  expect(aendereVorgabe(v, 'bis', -1, 'gewicht')).toMatchObject({ von: 7, bis: 7 });
  expect(aendereVorgabe({ ...v, von: 30, bis: 45 }, 'bis', 1, 'sekunden').bis).toBe(50);
  for (const u of STARTUEBUNGEN) expect(standardVorgabe(u).uebungId).toBe(u.id);
  expect(standardVorgabe({ id: 'kniebeuge', messart: 'gewicht' })).toEqual(KRAFT[1]!.uebungen[0]);
});
