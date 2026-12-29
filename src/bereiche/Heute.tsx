import { useLiveQuery } from 'dexie-react-hooks';
import { usePlan, useUebungen } from '../bausteine/daten';
import { db, ersterEintrag, leseEinstellung } from '../db/db';
import { laufendesWorkout } from '../db/training';
import { tagName } from '../regeln/datum';
import { Symbol } from '../bausteine/Symbol';
import { sicherungFaellig, tageSeit } from '../regeln/sicherungErinnerung';
import { geschaetzteMinuten, laufHinweis, laufText, schlageVor } from '../regeln/training';
import { PlanStart } from './PlanStart';
import { KOERPERBEREICHE, type Aktionen, type Koerperbereich } from './typen';

function Einheit({ heute, starte, setzeFort, zeigeEinheit }: Aktionen & { heute: string }) {
  const stand = usePlan(), uebungen = useUebungen();
  const lage = useLiveQuery(async () => {
    const offen = await laufendesWorkout(db);
    return {
      offen, saetze: offen ? await db.saetze.where('workoutId').equals(offen.id).count() : 0,
      heuteTrainiert: !!(await db.laeufe.where('datum').equals(heute).count())
        || (await db.workouts.where('datum').equals(heute).toArray()).some((w) => w.status === 'abgeschlossen'),
    };
  }, [heute]);
  if (!stand || !lage || !uebungen) return null;
  if (lage.offen) {
    const w = lage.offen;
    return (
      <section className="karte">
        <h2>{w.titel}</h2>
        <p className="leise">{w.datum === heute ? 'Läuft gerade' : `Offen seit ${tagName(w.datum)}`}, {lage.saetze === 1 ? '1 Satz' : `${lage.saetze} Sätze`} gespeichert.</p>
        <button className="knopf" onClick={() => setzeFort(w.id)}>Fortsetzen</button>
      </section>
    );
  }
  if (!stand.plan) return <PlanStart heute={heute} />;
  const v = schlageVor({ ...stand, heute, heuteTrainiert: lage.heuteTrainiert }), e = v.einheit;
  if (!e) return <section className="karte"><h2>{v.grund}</h2><p className="leise">Zwölf Wochen liegen hinter dir. Deine Daten bleiben gespeichert.</p></section>;
  const spaeter = v.art === 'naechste';
  return (
    <section className="karte">
      <button className="kopf" onClick={() => zeigeEinheit(e.id)}><h2>{e.titel}</h2><Symbol name="info" /></button>
      <p className="leise">{v.grund} {e.lauf ? `${laufText(e.lauf)}.` : `${e.uebungen.length} Übungen, etwa ${geschaetzteMinuten(e.uebungen, uebungen)} Min.`}{e.leichter ? ' Leichtere Woche.' : ''}</p>
      {e.lauf && !spaeter && laufHinweis(e.lauf) && <p className="leise">{laufHinweis(e.lauf)}</p>}
      <button className={`knopf${spaeter ? ' zweit' : ''}`} onClick={() => starte(e)}>{e.lauf ? 'Lauf eintragen' : spaeter ? 'Schon jetzt starten' : 'Starten'}</button>
    </section>
  );
}

export function Heute({ zeigeAnalyse, ...aktionen }: Aktionen & { heute: string; zeigeAnalyse: (k: Koerperbereich) => void }) {
  const lage = useLiveQuery(async () => ({
    ersterEintrag: await ersterEintrag(db),
    letzteSicherung: await leseEinstellung(db, 'letzteSicherung'),
  }));
  const jetzt = new Date();
  return (
    <>
      <h1 className="titel">Noch kein Urteil. Dafür fehlen Trainingsdaten.</h1>
      {lage && sicherungFaellig({ ...lage, jetzt }) && (
        <aside className="karte hinweis">
          <p>{lage.letzteSicherung ? `Letzte Sicherung vor ${tageSeit(lage.letzteSicherung, jetzt)} Tagen.` : 'Deine Daten sind noch nicht gesichert.'}</p>
          <button onClick={() => aktionen.gehe('mehr')}>Sichern</button>
        </aside>
      )}
      <section className="urteile" aria-label="Fortschritt">
        <svg viewBox="0 0 390 300" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="grund" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--akzent)" stopOpacity=".2" /><stop offset="1" stopColor="var(--akzent)" stopOpacity="0" /></linearGradient>
            <linearGradient id="auslauf"><stop offset=".3" stopColor="#fff" /><stop offset=".62" stopColor="#000" /></linearGradient>
            <mask id="maske"><rect width="390" height="300" fill="url(#auslauf)" /></mask>
          </defs>
          <g mask="url(#maske)">
            {[50, 150, 250].map((y) => (
              <g key={y}>
                <path d={`M0 ${y + 14}C70 ${y + 14} 110 ${y} 200 ${y}H390V300H0Z`} fill="url(#grund)" />
                <path d={`M0 ${y + 14}C70 ${y + 14} 110 ${y} 200 ${y}H390`} fill="none" stroke="var(--akzent)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
              </g>
            ))}
          </g>
        </svg>
        <ul>
          {(Object.keys(KOERPERBEREICHE) as Koerperbereich[]).map((k) => (
            <li key={k}><button onClick={() => zeigeAnalyse(k)}><b>{KOERPERBEREICHE[k]}</b><span className="leise">noch zu wenig Daten</span></button></li>
          ))}
        </ul>
      </section>
      <Einheit {...aktionen} />
    </>
  );
}
