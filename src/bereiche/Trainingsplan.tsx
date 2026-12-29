import { useEffect, useRef, useState } from 'react';
import { useProfil, useUebungen } from '../bausteine/daten';
import { Symbol } from '../bausteine/Symbol';
import { db } from '../db/db';
import { leseWoche, speichereWoche, stelleWocheHer } from '../db/planung';
import type { Plan, Planeinheit } from '../db/typen';
import { tagKurz } from '../regeln/datum';
import { HAUPTZIELE, wunschVon, type Vorlage } from '../regeln/planer';
import { planEnde } from '../regeln/prognose';
import { Muskelbilanz, Wocheneditor } from './Wocheneditor';

/** Der ganze Plan zum Bearbeiten. Jede Änderung gilt sofort für alle kommenden Wochen. */
export function Trainingsplan({ plan, heute, erstelle }: { plan: Plan; heute: string; erstelle: () => void }) {
  const uebungen = useUebungen(), profil = useProfil(heute);
  const [woche, setzeWoche] = useState<Vorlage[]>(), [zurueck, setzeZurueck] = useState<Planeinheit[]>(), [meldung, setzeMeldung] = useState<'gespeichert' | 'zurueck' | 'fehler'>();
  const kette = useRef(Promise.resolve()), zuletzt = useRef(0);
  const lade = () => leseWoche(db, plan, heute).then((x) => setzeWoche(x.woche));
  useEffect(() => { void lade(); }, [plan.id, heute]);
  useEffect(() => { if (!meldung || meldung === 'fehler') return; const t = setTimeout(() => setzeMeldung(undefined), 6000); return () => clearTimeout(t); }, [meldung, zurueck]);
  if (!uebungen || !profil || !woche) return null;
  const wunsch = wunschVon(plan, profil), r = { uebungen, wunsch, profil };

  // Änderungen laufen nacheinander, damit schnelles Tippen nichts überholt.
  const aendere = (neu: Vorlage[]) => {
    setzeWoche(neu);
    const nr = ++zuletzt.current;
    kette.current = kette.current.then(async () => {
      // Eine neue Einheit kommt erst mit ihrer ersten Übung in den Plan.
      const vorher = await speichereWoche(db, plan, neu.filter((v) => v.lauf || v.uebungen.length), heute);
      if (nr === zuletzt.current) { setzeZurueck(vorher); setzeMeldung('gespeichert'); }
    }).catch(() => { setzeMeldung('fehler'); return lade(); });
  };
  const nimmZurueck = () => { const v = zurueck!; kette.current = kette.current.then(() => stelleWocheHer(db, plan, v, heute)).then(lade).then(() => { setzeZurueck(undefined); setzeMeldung('zurueck'); }).catch(() => setzeMeldung('fehler')); };
  return (
    <>
      <p className="mitte einzug leise">{HAUPTZIELE[wunsch.haupt].name}, bis {tagKurz(planEnde(plan))}. Jede Änderung gilt sofort für alle kommenden Wochen.</p>
      {woche.length ? <Muskelbilanz woche={woche} r={r} /> : <section className="karte"><p className="leise">In den kommenden Wochen steht nichts mehr an.</p></section>}
      <Wocheneditor {...r} woche={woche} setze={aendere} />
      <p className="leise klein mitte absatz">In leichteren Wochen rechnet die App die Sätze selbst herunter. Nur einen Termin änderst du in der Wochenansicht.</p>
      <button className="textknopf" onClick={erstelle}>Neuen Plan erstellen</button>
      {meldung && (
        <div className={`kurzmeldung ${meldung}`} role={meldung === 'fehler' ? 'alert' : 'status'}>
          <Symbol name={meldung === 'fehler' ? 'achtung' : 'haken'} /><span>{meldung === 'gespeichert' ? 'Gespeichert' : meldung === 'zurueck' ? 'Zurückgenommen' : 'Nicht gespeichert. Versuch es noch einmal.'}</span>
          {meldung === 'gespeichert' && zurueck && <button onClick={nimmZurueck}>Rückgängig</button>}
        </div>
      )}
    </>
  );
}
