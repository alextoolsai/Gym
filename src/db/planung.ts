import { leichtereSaetze } from '../daten/plan';
import { montagVon, plusTage, tageZwischen, wochentag } from '../regeln/datum';
import { GRENZEN, vorlageVon } from '../regeln/planung';
import { laufKm, type Vorlage } from '../regeln/planer';
import { istAngepasst, planwoche, type Planwoche } from '../regeln/wochenplan';
import type { GymDatenbank } from './db';
import type { Plan, Planeinheit, UebungsVorgabe } from './typen';

const kopie = (u: UebungsVorgabe[], leichter: boolean) => u.map((v) => ({ ...v, saetze: leichter ? leichtereSaetze(v.saetze) : v.saetze }));

/** Einheiten mit Workout (auch laufendem) oder Lauf werden nie mehr verändert. */
async function benutzte(db: GymDatenbank): Promise<Set<string | undefined>> {
  return new Set([...(await db.workouts.toArray()), ...(await db.laeufe.toArray())].map((x) => x.planeinheitId));
}
const tabellen = (db: GymDatenbank) => [db.planeinheiten, db.workouts, db.laeufe];

/** Diese Einheit und auf Wunsch alle folgenden derselben Art. */
async function betroffene(db: GymDatenbank, e: Planeinheit, immer: boolean): Promise<{ ziele: Planeinheit[]; alle: Planeinheit[]; benutzt: Set<string | undefined> }> {
  const benutzt = await benutzte(db);
  const alle = await db.planeinheiten.where('planId').equals(e.planId).toArray();
  const ziele = alle.filter((x) => !benutzt.has(x.id) && (x.id === e.id || (immer && x.datum >= e.datum && vorlageVon(x) === vorlageVon(e))));
  return { ziele, alle, benutzt };
}

export interface Aenderung {
  titel?: string;
  uebungen?: UebungsVorgabe[];
  optional?: boolean;
  km?: number;
  /** Neuer Wochentag, 0 = Montag. Liegt dort schon etwas Offenes, tauschen beide. */
  tag?: number;
}

export async function aendereEinheit(db: GymDatenbank, id: string, a: Aenderung, immer: boolean, heute: string): Promise<void> {
  if (a.titel !== undefined && !a.titel.trim()) throw new Error('Die Einheit braucht einen Namen.');
  await db.transaction('rw', tabellen(db), async () => {
    const e = await db.planeinheiten.get(id);
    if (!e) return;
    if (a.uebungen && !a.uebungen.length) throw new Error('Die Einheit braucht mindestens eine Übung.');
    const { ziele, alle, benutzt } = await betroffene(db, e, immer);
    const vorlage = vorlageVon(e), mehrKm = a.km !== undefined && e.lauf ? a.km - e.lauf.km : 0;
    for (const x of ziele) {
      // In leichteren Wochen gilt dauerhaft Geändertes mit weniger Sätzen. Einmalige Änderungen gelten genau so.
      const uebungen = a.uebungen && kopie(a.uebungen, x.leichter && x.id !== e.id);
      const lauf = x.lauf && mehrKm ? { ...x.lauf, km: Math.min(GRENZEN.km[1], Math.max(GRENZEN.km[0], x.lauf.km + mehrKm)) } : undefined;
      let datum = x.datum;
      if (a.tag !== undefined) {
        const ziel = plusTage(montagVon(x.datum), a.tag);
        if (ziel >= heute && ziel !== x.datum) {
          for (const y of alle.filter((y) => y.datum === ziel && y.id !== x.id && !benutzt.has(y.id) && !y.ausfall)) {
            await db.planeinheiten.update(y.id, { datum: x.datum });
          }
          datum = ziel;
        }
      }
      await db.planeinheiten.update(x.id, {
        vorlage, datum, ...(a.titel !== undefined ? { titel: a.titel.trim() } : {}), ...(uebungen ? { uebungen } : {}),
        ...(a.optional !== undefined ? { optional: a.optional } : {}), ...(lauf ? { lauf } : {}),
      });
    }
  });
}

/** Legt eine eigene Einheit an, einmalig oder für jede Woche bis zum Ende des Plans. */
export async function legeEinheitAn(
  db: GymDatenbank, plan: Plan, neu: { titel: string; uebungen: UebungsVorgabe[]; datum: string; optional: boolean }, jedeWoche: boolean,
): Promise<void> {
  if (!neu.titel.trim() || !neu.uebungen.length) throw new Error('Name oder Übungen fehlen.');
  const vorlage = crypto.randomUUID(), ende = plusTage(plan.startdatum, plan.laufzeitWochen * 7 - 1);
  const einheiten: Planeinheit[] = [];
  for (let datum = neu.datum; einheiten.length === 0 || (jedeWoche && datum <= ende); datum = plusTage(datum, 7)) {
    const woche = Math.floor(tageZwischen(plan.startdatum, datum) / 7) + 1, leichter = plan.leichtereWochen.includes(woche);
    einheiten.push({
      id: `${vorlage}-w${woche}`, planId: plan.id, woche, tag: wochentag(datum), datum, typ: 'kraft', titel: neu.titel.trim(), vorlage,
      uebungen: kopie(neu.uebungen, leichter && jedeWoche), optional: neu.optional, leichter,
    });
  }
  await db.planeinheiten.bulkAdd(einheiten);
}

/** Nimmt eine Einheit ab diesem Datum dauerhaft aus dem Plan. Trainiertes und Ausfälle bleiben. */
export async function streicheAbJetzt(db: GymDatenbank, id: string): Promise<void> {
  await db.transaction('rw', tabellen(db), async () => {
    const e = await db.planeinheiten.get(id);
    if (!e) return;
    const { ziele } = await betroffene(db, e, true);
    await db.planeinheiten.bulkDelete(ziele.filter((x) => !x.ausfall).map((x) => x.id));
  });
}

/** Tauscht eine Übung im laufenden Workout, solange für sie noch kein Satz gespeichert ist. */
export async function tauscheImWorkout(db: GymDatenbank, workoutId: string, alt: string, neu: UebungsVorgabe): Promise<boolean> {
  return db.transaction('rw', db.workouts, db.saetze, async () => {
    const w = await db.workouts.get(workoutId);
    if (!w || w.status !== 'laufend' || w.uebungen.some((v) => v.uebungId === neu.uebungId)) return false;
    if (await db.saetze.where('[workoutId+uebungId]').equals([workoutId, alt]).count()) return false;
    await db.workouts.update(workoutId, { uebungen: w.uebungen.map((v) => (v.uebungId === alt ? neu : v)) });
    return true;
  });
}

/* ---------- Ganzen Trainingsplan bearbeiten ---------- */
/** Die normale Woche des Plans, wie sie ab heute gilt. */
export async function leseWoche(db: GymDatenbank, plan: Plan, heute: string): Promise<Planwoche> {
  return planwoche(plan, await db.planeinheiten.where('planId').equals(plan.id).toArray(), await benutzte(db), heute);
}

/**
 * Überträgt eine geänderte Woche auf alle kommenden Wochen. Trainiertes, Vergangenes und einzeln angepasste
 * Einheiten bleiben. Gibt den vorherigen Stand zum Rückgängigmachen zurück.
 */
export async function speichereWoche(db: GymDatenbank, plan: Plan, neu: Vorlage[], heute: string): Promise<Planeinheit[]> {
  return db.transaction('rw', [...tabellen(db), db.plaene], async () => {
    const { woche: alt, gruppen } = await leseWoche(db, plan, heute), vorher = [...gruppen.values()].flat(), da = new Map(neu.map((v) => [v.id, v]));
    for (const a of alt) {
      const n = da.get(a.id), liste = gruppen.get(a.id)!;
      if (!n) { await db.planeinheiten.bulkDelete(liste.filter((x) => !x.ausfall).map((x) => x.id)); continue; }
      if (JSON.stringify(n) === JSON.stringify(a)) continue;
      const mehrKm = n.lauf && a.lauf ? n.lauf.km - a.lauf.km : 0;
      for (const x of liste) {
        const eigen = istAngepasst(x, a, leichtereSaetze), ziel = plusTage(montagVon(x.datum), n.tag);
        await db.planeinheiten.update(x.id, {
          vorlage: a.id, optional: n.optional,
          ...(n.tag !== a.tag && wochentag(x.datum) === a.tag && ziel >= heute ? { datum: ziel, tag: n.tag } : {}),
          ...(!eigen && !x.lauf ? { titel: n.titel.trim() || a.titel, uebungen: kopie(n.uebungen, x.leichter) } : {}),
          ...(x.lauf && mehrKm ? { lauf: { ...x.lauf, km: Math.min(GRENZEN.km[1], Math.max(GRENZEN.km[0], x.lauf.km + mehrKm)) } } : {}),
        });
      }
    }
    const ab = Math.max(1, Math.floor(tageZwischen(plan.startdatum, heute) / 7) + 1);
    for (const v of neu.filter((x) => !gruppen.has(x.id))) {
      const km = v.lauf && laufKm(plan.laufzeitWochen - ab + 1, v.lauf.km);
      const dazu: Planeinheit[] = [];
      for (let woche = ab; woche <= plan.laufzeitWochen; woche++) {
        const datum = plusTage(plan.startdatum, (woche - 1) * 7 + v.tag), leichter = plan.leichtereWochen.includes(woche);
        if (datum < heute) continue;
        dazu.push({
          id: `${plan.id}-w${woche}-${v.id}`, planId: plan.id, woche, tag: v.tag, datum, typ: v.lauf ? 'lauf' : 'kraft', titel: v.titel.trim() || 'Training', vorlage: v.id,
          uebungen: kopie(v.uebungen, leichter), optional: v.optional, leichter, ...(v.lauf ? { lauf: { ...v.lauf, km: km![woche - ab]! } } : {}),
        });
      }
      // Schon Trainiertes mit derselben Kennung bleibt unangetastet.
      const vorhanden = new Set(await db.planeinheiten.where('planId').equals(plan.id).primaryKeys());
      await db.planeinheiten.bulkAdd(dazu.filter((x) => !vorhanden.has(x.id)));
    }
    await merkeTage(db, plan.id, neu);
    return vorher;
  });
}
async function merkeTage(db: GymDatenbank, planId: string, woche: Vorlage[]) {
  const p = await db.plaene.get(planId), krafttage = [...new Set(woche.filter((v) => !v.lauf).map((v) => v.tag))].sort((a, b) => a - b), lauftage = [...new Set(woche.filter((v) => v.lauf).map((v) => v.tag))].sort((a, b) => a - b);
  if (p) await db.plaene.update(planId, { krafttage, lauftage });
}

/** Macht die letzte Änderung rückgängig. Was seitdem trainiert wurde, bleibt. */
export async function stelleWocheHer(db: GymDatenbank, plan: Plan, vorher: Planeinheit[], heute: string): Promise<void> {
  await db.transaction('rw', [...tabellen(db), db.plaene], async () => {
    const benutzt = await benutzte(db), { gruppen } = await leseWoche(db, plan, heute);
    await db.planeinheiten.bulkDelete([...gruppen.values()].flat().map((x) => x.id));
    await db.planeinheiten.bulkPut(vorher.filter((x) => !benutzt.has(x.id)));
    await merkeTage(db, plan.id, (await leseWoche(db, plan, heute)).woche);
  });
}
