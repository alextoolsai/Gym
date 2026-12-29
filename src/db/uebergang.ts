import { AUSGANGSLAUF, BEINE_SCHWER, KRAFT, LAUFTAG, erzeugePlan } from '../daten/plan';
import { plusTage, tagVon, tageZwischen } from '../regeln/datum';
import type { GymDatenbank } from './db';
import { aktiverPlan } from './training';
import type { Planeinheit, UebungsVorgabe } from './typen';

/**
 * Einmaliger Wunsch zum Jahreswechsel: Mittwoch Beine, Donnerstag Rücken und
 * Bizeps, der feste Plan beginnt erst am 02.01.2027. Ab 2027 ohne Wirkung.
 */
const MONTAG = '2026-12-28';
const PLAN_AB = '2027-01-02';
const RUECKEN_BIZEPS: UebungsVorgabe[] = [
  { uebungId: 'latzug', saetze: 3, von: 8, bis: 12 },
  { uebungId: 'rudern-brustgestuetzt', saetze: 3, von: 8, bis: 12 },
  { uebungId: 'face-pulls', saetze: 3, von: 12, bis: 15 },
  { uebungId: 'bizeps-kabel', saetze: 3, von: 10, bis: 15 },
  { uebungId: 'rueckenstrecker', saetze: 2, von: 12, bis: 15 },
];

export async function richteJahreswechselEin(db: GymDatenbank, jetzt: Date): Promise<void> {
  if (tagVon(jetzt) > '2026-12-31') return;
  await db.transaction('rw', [db.plaene, db.planeinheiten, db.workouts, db.laeufe, db.einstellungen], async () => {
    if (await db.einstellungen.get('jahreswechselEingerichtet')) return;
    const alt = await aktiverPlan(db);
    // Ein neues Gerät ohne Trainingsdaten startet leer und legt seinen Plan selbst an.
    if (!alt && !(await db.workouts.count())) { await db.einstellungen.put({ id: 'jahreswechselEingerichtet', wert: true }); return; }
    const id = alt?.id ?? crypto.randomUUID();
    const { plan, einheiten } = erzeugePlan(id, MONTAG, PLAN_AB);
    // Lief der Plan schon ab dieser Woche, bleiben spätere Wochen samt verschobener Tage, wie sie sind.
    const betroffen = (e: Planeinheit) => alt?.startdatum !== MONTAG || e.woche === 1;

    // Alles, wozu es schon ein Workout oder einen Lauf gibt, bleibt unangetastet.
    const benutzt = new Set([...(await db.workouts.toArray()), ...(await db.laeufe.toArray())].map((x) => x.planeinheitId));
    const vorhanden = await db.planeinheiten.where('planId').equals(id).toArray();
    await db.planeinheiten.bulkDelete(vorhanden.filter((e) => betroffen(e) && !benutzt.has(e.id)).map((e) => e.id));

    const extra = (datum: string, titel: string, uebungen: UebungsVorgabe[]): Planeinheit => ({
      id: `${id}-extra-${datum}`, planId: id, woche: 1, tag: tageZwischen(MONTAG, datum), datum, typ: 'kraft', titel, uebungen, optional: false, leichter: false,
    });
    await db.plaene.put(alt ? { ...alt, startdatum: MONTAG } : plan);
    await db.planeinheiten.bulkAdd([
      extra(plusTage(MONTAG, 2), BEINE_SCHWER, KRAFT.find((k) => k.titel === BEINE_SCHWER)!.uebungen),
      extra(plusTage(MONTAG, 3), 'Rücken und Bizeps', RUECKEN_BIZEPS),
      ...einheiten.filter((e) => betroffen(e) && !benutzt.has(e.id)),
    ]);
    await db.einstellungen.put({ id: 'jahreswechselEingerichtet', wert: true });
  });
}

/** Einmaliger Wunsch: Der Plan beginnt am Samstag, 02.01.2027, mit einem Rückentraining. */
export async function richteRueckenstartEin(db: GymDatenbank, jetzt: Date): Promise<void> {
  if (tagVon(jetzt) > PLAN_AB) return;
  await db.transaction('rw', [db.plaene, db.planeinheiten, db.einstellungen], async () => {
    const plan = await aktiverPlan(db);
    if (!plan || (await db.einstellungen.get('rueckenstartEingerichtet'))) return;
    const { titel, uebungen } = KRAFT[0]!;
    await db.planeinheiten.put({
      id: `${plan.id}-extra-${PLAN_AB}`, planId: plan.id, woche: 1, tag: 5, datum: PLAN_AB, typ: 'kraft', titel, uebungen, optional: false, leichter: false,
    });
    await db.einstellungen.put({ id: 'rueckenstartEingerichtet', wert: true });
  });
}

/**
 * Stellt einen Plan mit zwei Läufen pro Woche auf einen lockeren Lauf um.
 * Gelaufenes bleibt stehen, verschobene Tage auch.
 */
export async function richteEinenLaufEin(db: GymDatenbank): Promise<void> {
  await db.transaction('rw', [db.plaene, db.planeinheiten, db.workouts, db.laeufe, db.einstellungen], async () => {
    if (await db.einstellungen.get('einLaufEingerichtet')) return;
    const plan = await aktiverPlan(db);
    if (plan) {
      const neu = new Map(erzeugePlan(plan.id, plan.startdatum, plan.startdatum).einheiten.map((e) => [e.id, e]));
      const benutzt = new Set([...(await db.workouts.toArray()), ...(await db.laeufe.toArray())].map((x) => x.planeinheitId));
      const alt = await db.planeinheiten.where('planId').equals(plan.id).toArray();
      for (const e of alt.filter((x) => x.lauf && !benutzt.has(x.id))) {
        const ersatz = neu.get(e.id);
        if (ersatz) await db.planeinheiten.put({ ...e, titel: ersatz.titel, lauf: ersatz.lauf! });
        else await db.planeinheiten.delete(e.id);
      }
      // Ohne Halbmarathon-Test entfällt auch die Ausnahme für die Beine in der letzten Woche.
      const beine = neu.get(`${plan.id}-w${plan.laufzeitWochen}-t1`);
      if (beine && !alt.some((e) => e.id === beine.id)) await db.planeinheiten.add(beine);
      await db.plaene.update(plan.id, { lauftage: [LAUFTAG] });
    }
    await db.einstellungen.put({ id: 'einLaufEingerichtet', wert: true });
  });
}

/** Bis Version 0.7 standen Halbmarathon und Knie fest in der App. Jetzt gehören sie zum Profil dieses Geräts. */
export async function richteProfilEin(db: GymDatenbank): Promise<void> {
  await db.transaction('rw', [db.plaene, db.workouts, db.einstellungen], async () => {
    if (await db.einstellungen.get('profilEingerichtet')) return;
    if ((await db.plaene.count()) || (await db.workouts.count())) {
      if (!(await db.einstellungen.get('ausgangslauf'))) await db.einstellungen.put({ id: 'ausgangslauf', wert: AUSGANGSLAUF });
      if (!(await db.einstellungen.get('beschwerden'))) await db.einstellungen.put({ id: 'beschwerden', wert: ['knie'] });
    }
    await db.einstellungen.put({ id: 'profilEingerichtet', wert: true });
  });
}
