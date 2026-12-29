import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { Workout } from '../db/typen';
import { besterSatz, gewichtsverlauf, sitzungen, vergleicheMitLetztem } from '../regeln/analyse';
import { satzText } from '../regeln/training';
import { useUebungen } from './daten';
import { Marke } from './Diagramme';

/** Alle Sätze eines Workouts und der Vergleich mit dem letzten Mal, Übung für Übung. */
export function Zusammenfassung({ workout }: { workout: Workout }) {
  const uebungen = useUebungen();
  const daten = useLiveQuery(async () => {
    const saetze = await db.saetze.where('uebungId').anyOf(workout.uebungen.map((v) => v.uebungId)).toArray();
    const frueher = (await db.workouts.bulkGet([...new Set(saetze.map((s) => s.workoutId))])).filter((w): w is Workout => !!w && w.id !== workout.id && w.begonnenAm < workout.begonnenAm);
    return { saetze: saetze.filter((s) => s.workoutId === workout.id).sort((a, b) => a.nummer - b.nummer), alle: sitzungen(frueher, saetze), gewicht: gewichtsverlauf(await db.messwerte.where('art').equals('gewicht').toArray()) };
  }, [workout.id]);
  if (!daten || !uebungen) return null;
  const zaehlt = !workout.leichtereWoche && !workout.unterwegs;
  const zeilen = workout.uebungen.map(({ uebungId }) => {
    const u = uebungen.get(uebungId), saetze = daten.saetze.filter((x) => x.uebungId === uebungId);
    const zuletzt = daten.alle.get(uebungId)?.filter((x) => x.zaehlt).at(-1), bester = u && zuletzt && besterSatz(zuletzt.saetze, u);
    const urteil = u && zuletzt && saetze.length && zaehlt ? vergleicheMitLetztem({ workoutId: workout.id, datum: workout.datum, saetze, zaehlt }, zuletzt, u, daten.gewicht) : undefined;
    return { uebungId, u, saetze, bester, urteil };
  });
  const verglichen = zeilen.filter((z) => z.urteil), besser = verglichen.filter((z) => z.urteil === 'besser').length;
  return (
    <>
      {verglichen.length > 0 && <p className="absatz">{besser} von {verglichen.length} Übungen besser als beim letzten Mal.</p>}
      {!zaehlt && <p className="leise absatz">{workout.unterwegs ? 'Unterwegs trainiert. Das zählt für Trainingstreue und Sätze, aber nicht für den Trend.' : 'Leichtere Woche: Weniger ist hier richtig, deshalb kein Vergleich.'}</p>}
      <dl className="liste">
        {zeilen.map(({ uebungId, u, saetze, bester, urteil }) => (
          <div key={uebungId}>
            <dt>{u?.name}{urteil && <span className="klein"><Marke urteil={urteil} text={{ besser: 'besser', stabil: 'gleich', schlechter: 'weniger' }[urteil]} /></span>}{bester && saetze.length > 0 && <span className="leise klein block">zuletzt {satzText(bester, u)}</span>}</dt>
            <dd>{saetze.length ? saetze.map((x) => <span key={x.id}>{satzText(x, u)}</span>) : 'ausgelassen'}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
