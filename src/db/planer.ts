import type { Sitzung } from '../regeln/analyse';
import { sitzungen } from '../regeln/analyse';
import { tageZwischen } from '../regeln/datum';
import { bauePlan, HAUPTZIELE, NEBENZIELE, type Vorlageneinheit } from '../regeln/planer';
import type { GymDatenbank } from './db';
import type { Planwunsch, Workout, Ziel } from './typen';

/**
 * Übernimmt einen neuen Plan ab `montag`. Alles davor bleibt samt Trainingstreue stehen.
 * Danach entfallen nur Einheiten, zu denen es weder Workout noch Lauf gibt.
 */
export async function uebernimmPlan(db: GymDatenbank, a: { wunsch: Planwunsch; woche: Vorlageneinheit[]; montag: string; heute: string }): Promise<void> {
  const id = crypto.randomUUID();
  await db.transaction('rw', [db.plaene, db.planeinheiten, db.workouts, db.laeufe, db.ziele], async () => {
    const laeufe = await db.laeufe.toArray();
    const { plan, einheiten } = bauePlan({ id, ...a, laeufe });
    const benutzt = new Set([...(await db.workouts.toArray()), ...laeufe].map((x) => x.planeinheitId));
    const spaeter = (await db.planeinheiten.toArray()).filter((e) => e.datum >= a.montag);
    // Schon eingetragene Ausfälle, etwa ein Urlaub, gelten auch für den neuen Plan.
    const ausfaelle = new Map(spaeter.flatMap((e) => (e.ausfall ? [[e.datum, e.ausfall] as const] : [])));
    await db.planeinheiten.bulkDelete(spaeter.filter((e) => !benutzt.has(e.id)).map((e) => e.id));
    for (const e of spaeter.filter((x) => benutzt.has(x.id))) await db.planeinheiten.update(e.id, { planId: id });
    for (const p of await db.plaene.toArray()) {
      const wochen = Math.ceil(tageZwischen(p.startdatum, a.montag) / 7);
      if (wochen <= 0) await db.plaene.delete(p.id);
      else if (wochen < p.laufzeitWochen) await db.plaene.update(p.id, { laufzeitWochen: wochen, leichtereWochen: p.leichtereWochen.filter((w) => w <= wochen) });
    }
    const ziele: Ziel[] = [
      { id: `${id}-haupt`, art: a.wunsch.haupt, bezeichnung: HAUPTZIELE[a.wunsch.haupt][0], rang: 'haupt' },
      ...a.wunsch.neben.map((n): Ziel => ({ id: `${id}-${n}`, art: n, bezeichnung: NEBENZIELE[n], rang: 'neben' })),
    ];
    await db.ziele.bulkAdd(ziele);
    await db.plaene.add({ ...plan, zielIds: ziele.map((z) => z.id) });
    await db.planeinheiten.bulkAdd(einheiten.map((e) => { const ausfall = ausfaelle.get(e.datum); return ausfall ? { ...e, ausfall } : e; }));
  });
}

/** Je Übung gibt es höchstens ein Ziel. */
export const zielId = (uebungId: string) => `uebung-${uebungId}`;
export async function setzeZiel(db: GymDatenbank, uebungId: string, bezeichnung: string, startwert: number, zielwert: number): Promise<void> {
  await db.ziele.put({ id: zielId(uebungId), art: 'uebung', uebungId, bezeichnung, startwert, zielwert, rang: 'neben' });
}
export const entferneZiel = (db: GymDatenbank, uebungId: string) => db.ziele.delete(zielId(uebungId));

/** Alle früheren Einheiten einer Übung, älteste zuerst. */
export async function sitzungenVon(db: GymDatenbank, uebungId: string): Promise<Sitzung[]> {
  const saetze = await db.saetze.where('uebungId').equals(uebungId).toArray();
  const workouts = (await db.workouts.bulkGet([...new Set(saetze.map((s) => s.workoutId))])).filter((w): w is Workout => !!w);
  return sitzungen(workouts, saetze).get(uebungId) ?? [];
}
