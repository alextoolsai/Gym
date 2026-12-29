import { UEBUNGEN } from '../daten/katalog';
import { fuerUnterwegs } from '../regeln/uebungen';
import { erzeugePlan } from '../daten/plan';
import { montagVon, tagVon } from '../regeln/datum';
import type { GymDatenbank } from './db';
import type { Ausfall, AusfallGrund, Lauf, Plan, Planeinheit, Satz, Workout } from './typen';

const neueId = () => crypto.randomUUID();

/** Legt fehlende Übungen an. Vorhandene behalten deine Einstellungen und bekommen nur die Alternative für unterwegs. */
export async function legeUebungenAn(db: GymDatenbank): Promise<void> {
  await db.transaction('rw', db.uebungen, async () => {
    const da = new Map((await db.uebungen.toArray()).map((u) => [u.id, u]));
    await db.uebungen.bulkAdd(UEBUNGEN.filter((u) => !da.has(u.id)));
    for (const { id, alternativeUnterwegsId: neu } of UEBUNGEN) {
      const alt = da.get(id);
      if (neu && alt && alt.alternativeUnterwegsId !== neu) await db.uebungen.update(id, { alternativeUnterwegsId: neu });
    }
  });
}

/* ---------- Plan ---------- */
export const aktiverPlan = (db: GymDatenbank): Promise<Plan | undefined> => db.plaene.orderBy('startdatum').last();
export const planeinheiten = async (db: GymDatenbank, planId: string): Promise<Planeinheit[]> =>
  (await db.planeinheiten.where('planId').equals(planId).toArray()).sort((a, b) => a.datum.localeCompare(b.datum));

export async function startePlan(db: GymDatenbank, montag: string, jetzt: Date): Promise<void> {
  await db.transaction('rw', db.plaene, db.planeinheiten, async () => {
    if (await db.plaene.count()) return;
    const { plan, einheiten } = erzeugePlan(neueId(), montag, tagVon(jetzt));
    await db.plaene.add(plan);
    await db.planeinheiten.bulkAdd(einheiten);
  });
}

/** Einheiten, zu denen es ein abgeschlossenes Workout oder einen Lauf gibt. */
export async function erledigteEinheiten(db: GymDatenbank): Promise<Set<string>> {
  const w = await db.workouts.where('status').equals('abgeschlossen').toArray();
  return new Set([...w, ...(await db.laeufe.toArray())].flatMap((x) => (x.planeinheitId ? [x.planeinheitId] : [])));
}

/** Nimmt einen Plan zurück, solange noch nichts davon trainiert oder angepasst wurde. */
export async function nimmPlanZurueck(db: GymDatenbank, planId: string): Promise<boolean> {
  return db.transaction('rw', db.plaene, db.planeinheiten, db.workouts, db.laeufe, async () => {
    const ids = new Set(await db.planeinheiten.where('planId').equals(planId).primaryKeys());
    const benutzt = [...(await db.workouts.toArray()), ...(await db.laeufe.toArray())].some((x) => x.planeinheitId && ids.has(x.planeinheitId));
    if (benutzt || (await db.planeinheiten.where('planId').equals(planId).toArray()).some((e) => e.ausfall || e.vorlage)) return false;
    await db.planeinheiten.where('planId').equals(planId).delete();
    await db.plaene.delete(planId);
    return true;
  });
}

/**
 * Legt eine Einheit auf einen anderen Tag derselben Woche. Liegt dort schon eine offene, tauschen beide.
 * Verpasste Einheiten werden in der laufenden Woche nachgeholt, ohne dass eine andere in die Vergangenheit rutscht.
 */
export async function verschiebe(db: GymDatenbank, einheitId: string, datum: string, heute: string): Promise<void> {
  const erledigt = await erledigteEinheiten(db);
  await db.transaction('rw', db.planeinheiten, async () => {
    const e = await db.planeinheiten.get(einheitId);
    if (!e || e.datum === datum || datum < heute) return;
    const verpasst = e.datum < heute;
    if (montagVon(verpasst ? heute : e.datum) !== montagVon(datum)) return;
    const andere = (await db.planeinheiten.where('planId').equals(e.planId).toArray())
      .filter((x) => x.datum === datum && x.id !== e.id && !erledigt.has(x.id) && !x.ausfall);
    if (!verpasst) for (const x of andere) await db.planeinheiten.update(x.id, { datum: e.datum });
    await db.planeinheiten.update(e.id, { datum });
  });
}

/* ---------- Ausfälle ---------- */
/** Trägt einen Ausfall ein. Erledigte Einheiten bleiben erledigt. */
export async function trageAusfallEin(db: GymDatenbank, ids: string[], grund: AusfallGrund, notiz: string, jetzt: Date): Promise<void> {
  const text = notiz.trim();
  if (grund === 'sonstiges' && !text) throw new Error('Bei „Sonstiges“ fehlt der Grund.');
  const ausfall: Ausfall = { grund, eingetragenAm: jetzt.toISOString(), ...(text ? { notiz: text } : {}) };
  const erledigt = await erledigteEinheiten(db);
  await db.planeinheiten.where('id').anyOf(ids.filter((id) => !erledigt.has(id))).modify({ ausfall });
}
export async function nimmAusfallZurueck(db: GymDatenbank, id: string): Promise<void> {
  await db.planeinheiten.where('id').equals(id).modify((e) => { delete e.ausfall; });
}

/* ---------- Workout ---------- */
export const laufendesWorkout = (db: GymDatenbank): Promise<Workout | undefined> => db.workouts.where('status').equals('laufend').first();

/** Startet ein Workout, unterwegs mit Übungen ohne Geräte. Läuft schon eines, wird dieses fortgesetzt. */
export async function starteWorkout(db: GymDatenbank, e: Planeinheit, jetzt: Date, unterwegs = false): Promise<string> {
  return db.transaction('rw', db.workouts, db.uebungen, async () => {
    const offen = await laufendesWorkout(db);
    if (offen) return offen.id;
    const id = neueId();
    await db.workouts.add({
      id, datum: tagVon(jetzt), begonnenAm: jetzt.toISOString(), planeinheitId: e.id, status: 'laufend', unterwegs,
      leichtereWoche: e.leichter, titel: e.titel, position: 0,
      uebungen: unterwegs ? fuerUnterwegs(e.uebungen, new Map((await db.uebungen.toArray()).map((u) => [u.id, u]))) : e.uebungen,
    });
    return id;
  });
}

export const saetzeVon = async (db: GymDatenbank, workoutId: string): Promise<Satz[]> =>
  (await db.saetze.where('workoutId').equals(workoutId).toArray()).sort((a, b) => a.nummer - b.nummer);

/** Sätze derselben Übung aus dem letzten abgeschlossenen Workout. */
export async function letzteSaetze(db: GymDatenbank, uebungId: string, ausser?: string): Promise<{ datum: string; saetze: Satz[] } | undefined> {
  const saetze = await db.saetze.where('uebungId').equals(uebungId).toArray();
  const workouts = (await db.workouts.bulkGet([...new Set(saetze.map((s) => s.workoutId))]))
    .filter((w): w is Workout => !!w && w.id !== ausser && w.status === 'abgeschlossen')
    .sort((a, b) => a.begonnenAm.localeCompare(b.begonnenAm));
  const w = workouts.at(-1);
  return w && { datum: w.datum, saetze: saetze.filter((s) => s.workoutId === w.id).sort((a, b) => a.nummer - b.nummer) };
}

export type SatzWerte = Pick<Satz, 'gewichtKg' | 'wiederholungen' | 'sekunden' | 'reserve'>;

/** Speichert einen Satz und startet die Pause, beides zusammen oder gar nicht. */
export async function speichereSatz(db: GymDatenbank, workoutId: string, uebungId: string, werte: SatzWerte, pauseSek: number, jetzt: Date): Promise<void> {
  await db.transaction('rw', db.saetze, db.workouts, async () => {
    const nummer = (await db.saetze.where('[workoutId+uebungId]').equals([workoutId, uebungId]).count()) + 1;
    await db.saetze.add({ id: neueId(), workoutId, uebungId, nummer, gespeichertAm: jetzt.toISOString(), ...werte });
    await db.workouts.update(workoutId, { pauseBis: new Date(jetzt.getTime() + pauseSek * 1000).toISOString() });
  });
}
export async function aendereSatz(db: GymDatenbank, satzId: string, werte: SatzWerte): Promise<void> {
  await db.saetze.where('id').equals(satzId).modify((s) => { delete s.reserve; Object.assign(s, werte); });
}
export async function loescheSatz(db: GymDatenbank, satzId: string): Promise<void> {
  await db.transaction('rw', db.saetze, async () => {
    const s = await db.saetze.get(satzId);
    if (!s) return;
    await db.saetze.delete(satzId);
    await db.saetze.where('[workoutId+uebungId]').equals([s.workoutId, s.uebungId]).modify((x) => { if (x.nummer > s.nummer) x.nummer -= 1; });
  });
}

export async function beendeWorkout(db: GymDatenbank, id: string, jetzt: Date): Promise<void> {
  await db.workouts.where('id').equals(id).modify((w) => { w.status = 'abgeschlossen'; w.beendetAm = jetzt.toISOString(); delete w.pauseBis; });
}
/** Löscht ein Workout mit allen Sätzen. Die Oberfläche fragt vorher nach. */
export async function loescheWorkout(db: GymDatenbank, id: string): Promise<void> {
  await db.transaction('rw', db.workouts, db.saetze, async () => {
    await db.saetze.where('workoutId').equals(id).delete();
    await db.workouts.delete(id);
  });
}

/* ---------- Läufe ---------- */
export async function speichereLauf(db: GymDatenbank, l: Omit<Lauf, 'id' | 'paceSekProKm' | 'test'> & { id?: string }): Promise<void> {
  await db.laeufe.put({ ...l, id: l.id ?? neueId(), paceSekProKm: l.dauerSek / l.distanzKm, test: l.typ === 'test' });
}
