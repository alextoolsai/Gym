import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, VORGABEN } from '../db/db';
import { erledigteEinheiten, laufendesWorkout } from '../db/training';
import type { EinstellungsWerte } from '../db/typen';
import { tagVon } from '../regeln/datum';
import { profilAus } from '../regeln/profil';
import { planAm } from '../regeln/prognose';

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
/** Angaben zur Person für Plan, Startgewichte und Analyse. */
export const useProfil = (heute: string) => useLiveQuery(async () => {
  const e = Object.fromEntries((await db.einstellungen.toArray()).map((z) => [z.id, z.wert])) as Partial<EinstellungsWerte>;
  return { ...profilAus(e, await db.messwerte.where('art').equals('gewicht').toArray(), heute), angaben: e };
}, [heute]);
/** Einheiten aller Pläne, damit Trainingstreue und alte Wochen auch nach einem Planwechsel stehen bleiben. */
export const usePlan = () => useLiveQuery(async () => {
  const plaene = await db.plaene.toArray(), plan = planAm(plaene, tagVon(new Date()));
  return { plan, plaene, einheiten: (await db.planeinheiten.toArray()).sort((a, b) => a.datum.localeCompare(b.datum)), erledigt: await erledigteEinheiten(db), laeuft: !!(await laufendesWorkout(db)) };
});
