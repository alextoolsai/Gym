import type { ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useAnalyse, type AnalyseDaten } from '../bausteine/analyse';
import { Marke, prozentText } from '../bausteine/Diagramme';
import type { Urteil } from '../regeln/analyse';
import { laufUrteil } from '../regeln/ausdauer';
import { SCHWELLEN } from '../regeln/schwellen';
import { treue } from '../regeln/treue';
import { useEinstellungen, usePlan, useProfil, useUebungen } from '../bausteine/daten';
import { db, ersterEintrag, leseEinstellung } from '../db/db';
import { laufendesWorkout } from '../db/training';
import { tagName } from '../regeln/datum';
import { Symbol } from '../bausteine/Symbol';
import { sicherungFaellig, tageSeit } from '../regeln/sicherungErinnerung';
import { geschaetzteMinuten, laufHinweis, laufText, schlageVor } from '../regeln/training';
import { Unterwegs } from '../bausteine/Unterwegs';
import { fuerUnterwegs } from '../regeln/uebungen';
import { PlanStart } from './PlanStart';
import { Planstand } from './Ziele';
import { wunschVon } from '../regeln/planer';
import { RueckblickHinweis } from './Rueckblick';
import { hauptaussage } from './Zielstand';
import type { Aktionen, Analysebereich } from './typen';

function Einheit({ heute, daten, starte, setzeFort, zeigeEinheit, erstellePlan }: Aktionen & { heute: string; daten: AnalyseDaten }) {
  const stand = usePlan(), uebungen = useUebungen(), unterwegs = useEinstellungen()?.unterwegs;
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
  if (!stand.plan) return <PlanStart heute={heute} erstelle={erstellePlan} />;
  const v = schlageVor({ ...stand, heute, heuteTrainiert: lage.heuteTrainiert }), e = v.einheit;
  if (!e) return (
    <section className="karte"><h2>{v.grund}</h2><p className="leise">{stand.plan.laufzeitWochen} Wochen liegen hinter dir.</p>
      <Planstand plan={stand.plan} daten={daten} heute={heute} />
      <button className="knopf" onClick={erstellePlan}>Nächsten Plan erstellen</button></section>
  );
  const spaeter = v.art === 'naechste';
  return (
    <section className="karte">
      <button className="kopf" onClick={() => zeigeEinheit(e.id)}><h2>{e.titel}</h2><Symbol name="info" /></button>
      <p className="leise">{v.grund} {e.lauf ? `${laufText(e.lauf)}.` : `${e.uebungen.length} Übungen, etwa ${geschaetzteMinuten(unterwegs ? fuerUnterwegs(e.uebungen, uebungen) : e.uebungen, uebungen)} Min.`}{e.leichter ? ' Leichtere Woche.' : ''}</p>
      {e.lauf && !spaeter && laufHinweis(e.lauf) && <p className="leise">{laufHinweis(e.lauf)}</p>}
      {!e.lauf && <Unterwegs />}
      <button className={`knopf${spaeter ? ' zweit' : ''}`} onClick={() => starte(e)}>{e.lauf ? 'Lauf eintragen' : spaeter ? 'Schon jetzt starten' : 'Starten'}</button>
    </section>
  );
}

export function Heute({ zeigeAnalyse, ...aktionen }: Aktionen & { heute: string; zeigeAnalyse: (k: Analysebereich) => void }) {
  const { heute } = aktionen;
  const lage = useLiveQuery(async () => ({
    ersterEintrag: await ersterEintrag(db),
    letzteSicherung: await leseEinstellung(db, 'letzteSicherung'),
  }));
  const daten = useAnalyse(heute), stand = usePlan(), profil = useProfil(heute);
  const jetzt = new Date();
  if (!daten || !stand || !profil) return null;
  const aussage = hauptaussage(daten, stand.plan && wunschVon(stand.plan, profil), heute);
  const lauf = laufUrteil(daten.laeufe, heute), t = treue({ ...stand, heute }), anzahl = daten.laeufe.length;
  const zeilen: { k: Analysebereich; name: string; text: ReactNode; urteil?: Urteil }[] = [
    { k: 'ganz', name: 'Kraft', ...(daten.ganz.trend ? { urteil: daten.ganz.trend.urteil, text: <Marke urteil={daten.ganz.trend.urteil} text={prozentText(daten.ganz.trend.prozent)} /> } : { text: daten.ganz.einheiten ? `${daten.ganz.einheiten} von ${SCHWELLEN.einheitenJeVergleich * 2} Einheiten` : 'noch keine Daten' }) },
    { k: 'ausdauer', name: 'Ausdauer', ...(lauf ? { urteil: lauf.urteil, text: <Marke urteil={lauf.urteil} text={prozentText(lauf.prozent)} /> } : { text: anzahl ? (anzahl === 1 ? '1 Lauf' : `${anzahl} Läufe`) : 'noch kein Lauf' }) },
    { k: 'ganz', name: 'Trainingstreue', text: t.prozent !== undefined ? `${t.prozent} %` : t.gezaehlt ? `${t.erledigt} von ${t.gezaehlt} Einheiten` : 'noch keine Daten' },
  ];
  return (
    <>
      <h1 className="titel">{aussage.titel}</h1>
      <p className="einzug leise">{aussage.text}</p>
      {lage && sicherungFaellig({ ...lage, jetzt }) && (
        <aside className="karte hinweis">
          <p>{lage.letzteSicherung ? `Letzte Sicherung vor ${tageSeit(lage.letzteSicherung, jetzt)} Tagen.` : 'Deine Daten sind noch nicht gesichert.'}</p>
          <button onClick={() => aktionen.gehe('mehr')}>Sichern</button>
        </aside>
      )}
      <RueckblickHinweis daten={daten} heute={heute} />
      <section className="urteile" aria-label="Fortschritt">
        <svg viewBox="0 0 390 300" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="grund" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--akzent)" stopOpacity=".2" /><stop offset="1" stopColor="var(--akzent)" stopOpacity="0" /></linearGradient>
            <linearGradient id="auslauf"><stop offset=".3" stopColor="#fff" /><stop offset=".62" stopColor="#000" /></linearGradient>
            <mask id="maske"><rect width="390" height="300" fill="url(#auslauf)" /></mask>
          </defs>
          <g mask="url(#maske)">
            {zeilen.map(({ name, urteil }, i) => {
              // Die Welle steigt oder fällt mit dem Urteil, ohne Urteil bleibt sie flach.
              const y = 50 + i * 100, v = y + (urteil === 'besser' ? 34 : urteil === 'schlechter' ? -30 : 4), d = `M0 ${v}C80 ${v} 110 ${y} 200 ${y}H390`;
              return <g key={name}><path d={`${d}V300H0Z`} fill="url(#grund)" /><path d={d} fill="none" stroke="var(--akzent)" strokeWidth="2" vectorEffect="non-scaling-stroke" /></g>;
            })}
          </g>
        </svg>
        <ul>
          {zeilen.map((z) => <li key={z.name}><button onClick={() => zeigeAnalyse(z.k)}><b>{z.name}</b><span className="leise">{z.text}</span></button></li>)}
        </ul>
      </section>
      <Einheit {...aktionen} daten={daten} />
    </>
  );
}
