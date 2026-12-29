import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { usePlan, useUebungen } from '../bausteine/daten';
import { Symbol } from '../bausteine/Symbol';
import { db } from '../db/db';
import { nimmPlanZurueck } from '../db/training';
import { LAUFNAME } from '../daten/plan';
import { montagVon, plusTage, TAGE, tageZwischen, tagKurz } from '../regeln/datum';
import { dauer, zahl } from '../regeln/text';
import { GRUENDE } from '../regeln/treue';
import { laufText } from '../regeln/training';
import { PlanStart } from './PlanStart';
import type { Aktionen } from './typen';

export function Plan({ heute, zeigeEinheit, trageLaufEin, trageAusfallEin, bearbeite }: Aktionen & { heute: string }) {
  const stand = usePlan(), uebungen = useUebungen();
  const [versatz, setzeVersatz] = useState(0);
  const montag = plusTage(montagVon(heute), versatz * 7);
  const laeufe = useLiveQuery(() => db.laeufe.where('datum').between(montag, plusTage(montag, 6), true, true).toArray(), [montag]);
  if (!stand || !uebungen || !laeufe) return null;
  const { plan, einheiten, erledigt } = stand;
  const woche = plan ? tageZwischen(plan.startdatum, montag) / 7 + 1 : 0;
  const imPlan = plan && woche >= 1 && woche <= plan.laufzeitWochen;
  const tage = TAGE.map((name, i) => {
    const datum = plusTage(montag, i);
    return { name, datum, einheiten: einheiten.filter((e) => e.datum === datum), frei: laeufe.filter((l) => l.datum === datum && !l.planeinheitId) };
  });
  const leer = !tage.some((t) => t.einheiten.length || t.frei.length);
  return (
    <>
      <div className="wochenkopf">
        <button className="rund" aria-label="Vorige Woche" onClick={() => setzeVersatz(versatz - 1)}><Symbol name="zurueck" /></button>
        <div><h1>{imPlan ? `Woche ${woche} von ${plan.laufzeitWochen}` : 'Plan'}</h1>
          <p className="leise">{tagKurz(montag)} bis {tagKurz(plusTage(montag, 6))}{imPlan && plan.leichtereWochen.includes(woche) ? ', leichter' : ''}</p></div>
        <button className="rund" aria-label="Nächste Woche" onClick={() => setzeVersatz(versatz + 1)}><Symbol name="vor" /></button>
      </div>
      {!plan && <PlanStart heute={heute} />}
      {(plan || !leer) && (
        <section className="karte eng">
          {leer && <p className="leise leer">In dieser Woche liegt nichts an.</p>}
          <ul className="tage">
            {!leer && tage.map((t) => (
              <li key={t.datum} aria-current={t.datum === heute ? 'date' : undefined}>
                <span className="tag"><b>{t.name.slice(0, 2)}</b>{Number(t.datum.slice(8))}</span>
                <div>
                  {t.einheiten.map((e) => (
                    <button key={e.id} className="eintrag" onClick={() => zeigeEinheit(e.id)}>
                      <span><b>{e.titel}</b><span className="leise">{e.lauf ? laufText(e.lauf) : `${e.uebungen.length} Übungen${e.optional ? ', freiwillig' : ''}`}</span></span>
                      {erledigt.has(e.id) ? <span className="erledigt"><Symbol name="haken" />erledigt</span> : e.ausfall ? <span className="erledigt ausgefallen"><Symbol name="pause" />{GRUENDE[e.ausfall.grund]}</span> : <Symbol name="vor" />}
                    </button>
                  ))}
                  {t.frei.map((l) => (
                    <button key={l.id} className="eintrag" onClick={() => trageLaufEin({ lauf: l })}>
                      <span><b>{LAUFNAME[l.typ]}</b><span className="leise">{zahl(l.distanzKm)} km in {dauer(l.dauerSek)}</span></span>
                      <span className="erledigt"><Symbol name="haken" />erledigt</span>
                    </button>
                  ))}
                  {!t.einheiten.length && !t.frei.length && <p className="leise">Frei</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {imPlan && plusTage(montag, 6) >= heute && <button className="textknopf" onClick={() => bearbeite({ montag })}>Eigene Einheit anlegen</button>}
      <button className="textknopf" onClick={() => trageLaufEin({})}>Anderen Lauf eintragen</button>
      {plan && <button className="textknopf" onClick={() => trageAusfallEin()}>Mehrere Tage fallen aus</button>}
      {plan && !einheiten.some((e) => erledigt.has(e.id) || e.ausfall || e.vorlage) && (
        <button className="textknopf" onClick={() => void nimmPlanZurueck(db, plan.id).then(() => setzeVersatz(0))}>Startdatum ändern</button>
      )}
    </>
  );
}
