import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { saetzeVon } from '../db/training';
import type { Workout } from '../db/typen';
import { satzText } from '../regeln/training';
import { useUebungen } from './daten';

export function Zusammenfassung({ workout }: { workout: Workout }) {
  const saetze = useLiveQuery(() => saetzeVon(db, workout.id), [workout.id]);
  const uebungen = useUebungen();
  if (!saetze || !uebungen) return null;
  return (
    <dl className="liste">
      {workout.uebungen.map(({ uebungId }) => {
        const u = uebungen.get(uebungId), s = saetze.filter((x) => x.uebungId === uebungId);
        return (
          <div key={uebungId}>
            <dt>{u?.name}</dt>
            <dd>{s.length ? s.map((x) => <span key={x.id}>{satzText(x, u)}</span>) : 'ausgelassen'}</dd>
          </div>
        );
      })}
    </dl>
  );
}
