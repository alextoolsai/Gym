import { useLiveQuery } from 'dexie-react-hooks';
import { db, ersterEintrag, leseEinstellung } from '../db/db';
import { sicherungFaellig, tageSeit } from '../regeln/sicherungErinnerung';
import { KOERPERBEREICHE, type Bereich, type Koerperbereich } from './typen';

export function Heute({ gehe, zeigeAnalyse }: { gehe: (b: Bereich) => void; zeigeAnalyse: (k: Koerperbereich) => void }) {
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
          <button onClick={() => gehe('mehr')}>Sichern</button>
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
      <section className="karte">
        <h2>Noch kein Training geplant</h2>
        <p className="leise">Hier steht bald deine Einheit für heute, mit Begründung und Startknopf.</p>
      </section>
    </>
  );
}
