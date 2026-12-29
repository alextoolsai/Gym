import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, VORGABEN } from '../db/db';
import { aktiverPlan, erledigteEinheiten, laufendesWorkout, planeinheiten } from '../db/training';
import type { EinstellungsWerte } from '../db/typen';
import { tagVon } from '../regeln/datum';

/** Heutiger Tag. Springt auch dann um, wenn die App über Nacht offen blieb. */
export function useHeute(): string {
  const [tag, setze] = useState(() => tagVon(new Date()));
  useEffect(() => {
    const pruefe = () => setze(tagVon(new Date()));
    const t = setInterval(pruefe, 30_000);
    document.addEventListener('visibilitychange', pruefe);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', pruefe); };
  }, []);
  return tag;
}
export const useUebungen = () => useLiveQuery(async () => new Map((await db.uebungen.toArray()).map((u) => [u.id, u])));
export const useEinstellungen = () => useLiveQuery(async () => {
  const e = Object.fromEntries((await db.einstellungen.toArray()).map((z) => [z.id, z.wert])) as Partial<EinstellungsWerte>;
  return { ...VORGABEN, ...e };
});
export const usePlan = () => useLiveQuery(async () => {
  const plan = await aktiverPlan(db);
  return { plan, einheiten: plan ? await planeinheiten(db, plan.id) : [], erledigt: await erledigteEinheiten(db), laeuft: !!(await laufendesWorkout(db)) };
});
