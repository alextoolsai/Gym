import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { TEILBEREICHE, type Teilbereich } from '../daten/uebungen';
import { db } from '../db/db';
import { bereichsurteil, gewichtsverlauf, sitzungen, uebungsTrend, type Bereichsurteil, type UebungsLage } from '../regeln/analyse';
import { SCHWELLEN } from '../regeln/schwellen';
import { istKraft } from '../regeln/uebungen';
import { useUebungen } from './daten';

/** Alles, was „Heute“ und „Analyse“ für ihre Urteile brauchen. */
export function useAnalyse(heute: string) {
  const uebungen = useUebungen();
  const roh = useLiveQuery(async () => {
    const [workouts, saetze, laeufe, messwerte, ziele] = await Promise.all([
      db.workouts.toArray(), db.saetze.toArray(), db.laeufe.orderBy('datum').toArray(), db.messwerte.where('art').anyOf('gewicht', 'bauch').sortBy('datum'), db.ziele.toArray(),
    ]);
    return { workouts, saetze, laeufe, messwerte, ziele };
  });
  return useMemo(() => {
    if (!uebungen || !roh) return undefined;
    const gewicht = gewichtsverlauf(roh.messwerte), alle = sitzungen(roh.workouts, roh.saetze);
    const lagen: UebungsLage[] = [...alle].flatMap(([id, liste]) => {
      const uebung = uebungen.get(id);
      return uebung && istKraft(uebung) ? [{ uebung, lage: uebungsTrend(liste, uebung, gewicht, heute) }] : [];
    }).sort((a, b) => a.uebung.name.localeCompare(b.uebung.name, 'de'));
    const im = (k: Teilbereich) => lagen.filter((x) => (TEILBEREICHE[k].muskeln as readonly string[]).includes(x.uebung.muskelgruppen[0]!));
    return {
      ...roh, uebungen, gewicht, sitzungen: alle, im,
      ganz: bereichsurteil(lagen, SCHWELLEN.uebungenFuerGesamturteil),
      teile: Object.fromEntries((Object.keys(TEILBEREICHE) as Teilbereich[]).map((k) => [k, bereichsurteil(im(k))])) as Record<Teilbereich, Bereichsurteil>,
    };
  }, [uebungen, roh, heute]);
}
export type AnalyseDaten = NonNullable<ReturnType<typeof useAnalyse>>;
