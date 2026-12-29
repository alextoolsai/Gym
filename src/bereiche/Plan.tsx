import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { usePlan, useUebungen } from '../bausteine/daten';
import { Symbol } from '../bausteine/Symbol';
import { db } from '../db/db';
import { nimmPlanZurueck } from '../db/training';
import { LAUFNAME } from '../daten/plan';
import { montagVon, plusTage, TAGE, tageZwischen, tagKurz } from '../regeln/datum';
import { planAm, planEnde } from '../regeln/prognose';
import { dauer, zahl } from '../regeln/text';
import { GRUENDE } from '../regeln/treue';
import { laufText } from '../regeln/training';
import { PlanStart } from './PlanStart';
import { Trainingsplan } from './Trainingsplan';
import type { Aktionen } from './typen';

export function Plan({ heute, zeigeEinheit, trageLaufEin, trageAusfallEin, bearbeite, ...aktionen }: Aktionen & { heute: string }) {
  const stand = usePlan(), uebungen = useUebungen();
  const [versatz, setzeVersatz] = useState(0), [ansicht, setzeAnsicht] = useState<'woche' | 'plan'>('woche');
  const montag = plusTage(montagVon(heute), versatz * 7);
  const laeufe = useLiveQuery(() => db.laeufe.where('datum').between(montag, plusTage(montag, 6), true, true).toArray(), [montag]);
  if (!stand || !uebungen || !laeufe) return null;
  const { einheiten, erledigt } = stand, plan = planAm(stand.plaene, plusTage(montag, 6));
  const woche = plan ? tageZwischen(plan.startdatum, montag) / 7 + 1 : 0;
  const imPlan = plan && woche >= 1 && woche <= plan.laufzeitWochen;
  const tage = TAGE.map((name, i) => {
    const datum = plusTage(montag, i);
    return { name, datum, einheiten: einheiten.filter((e) => e.datum === datum), frei: laeufe.filter((l) => l.datum === datum && !l.planeinheitId) };
  });
  const leer = !tage.some((t) => t.einheiten.length || t.frei.length);
  // Bearbeitet wird der Plan der gezeigten Woche, bei alten Wochen der jetzige.
  const zuAendern = [plan, planAm(stand.plaene, heute)].find((p) => p && planEnde(p) >= heute);
  const umschalter = zuAendern && (
    <div className="wahl zweiteilig" role="group" aria-label="Ansicht">
      <button aria-pressed={ansicht === 'woche'} onClick={() => setzeAnsicht('woche')}>Woche</button><button aria-pressed={ansicht === 'plan'} onClick={() => setzeAnsicht('plan')}>Plan ändern</button>
    </div>
  );
  if (ansicht === 'plan' && zuAendern) return <>{umschalter}<h1 className="titel mitte">Dein Trainingsplan</h1><Trainingsplan key={zuAendern.id} plan={zuAendern} heute={heute} erstelle={() => aktionen.erstellePlan()} /></>;
  return (
    <>
      {umschalter}
      <div className="wochenkopf">
        <button className="rund" aria-label="Vorige Woche" onClick={() => setzeVersatz(versatz - 1)}><Symbol name="zurueck" /></button>
        <div><h1>{imPlan ? `Woche ${woche} von ${plan.laufzeitWochen}` : 'Plan'}</h1>
          <p className="leise">{tagKurz(montag)} bis {tagKurz(plusTage(montag, 6))}{imPlan && plan.leichtereWochen.includes(woche) ? ', leichter' : ''}</p></div>
        <button className="rund" aria-label="Nächste Woche" onClick={() => setzeVersatz(versatz + 1)}><Symbol name="vor" /></button>
      </div>
      {!plan && <PlanStart heute={heute} erstelle={() => aktionen.erstellePlan()} />}
      {plan && !imPlan && planEnde(plan) < montag && leer && <section className="karte"><h2>Kein Plan für diese Woche</h2><p className="leise">Dein letzter Plan endet am {tagKurz(planEnde(plan))}.</p><button className="knopf" onClick={() => aktionen.erstellePlan()}>Nächsten Plan erstellen</button></section>}
      {plan && !imPlan && planEnde(plan) < montag && leer ? null : (plan || !leer) && (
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
      {plan && <button className="textknopf" onClick={() => aktionen.erstellePlan()}>Neuen Plan erstellen</button>}
      {plan && stand.plaene.length === 1 && !plan.wunsch && !einheiten.some((e) => erledigt.has(e.id) || e.ausfall || e.vorlage) && (
        <button className="textknopf" onClick={() => void nimmPlanZurueck(db, plan.id).then(() => setzeVersatz(0))}>Startdatum ändern</button>
      )}
    </>
  );
}
