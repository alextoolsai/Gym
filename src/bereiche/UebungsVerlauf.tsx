import { useState } from 'react';
import type { AnalyseDaten } from '../bausteine/analyse';
import { Blatt } from '../bausteine/Blatt';
import { Linie, Marke, prozentText } from '../bausteine/Diagramme';
import type { Uebung } from '../db/typen';
import { besterSatz, uebungsTrend, werte, type Methode } from '../regeln/analyse';
import { plusTage, tagKurz } from '../regeln/datum';
import { SCHWELLEN } from '../regeln/schwellen';
import { rat } from '../regeln/steigerung';
import { zahl } from '../regeln/text';
import { satzText } from '../regeln/training';
import { punkteVon, ZielEingabe, Zielzeile } from './Ziele';

const ZEITRAUM = [['3 Monate', 91], ['1 Jahr', 365], ['Alles', 0]] as const;
const METHODE: Record<Methode, string> = {
  maximalkraft: 'Geschätzte Maximalkraft für eine Wiederholung, aus deinem besten Satz je Einheit.',
  gleichesGewicht: 'Meiste Wiederholungen bei gleichem Gewicht.',
  vergleichswert: 'Vergleichswert aus Gewicht und Wiederholungen.',
  wiederholungen: 'Meiste Wiederholungen in einem Satz.',
  sekunden: 'Längster Satz.',
};
const einheitVon = (m: Methode) => (n: number) => `${zahl(n, 1)} ${m === 'sekunden' ? 'Sek.' : m === 'maximalkraft' || m === 'vergleichswert' ? 'kg' : 'Wdh.'}`;

export function UebungsVerlauf({ u, daten, heute, schliesse }: { u: Uebung; daten: AnalyseDaten; heute: string; schliesse: () => void }) {
  const [tage, setzeTage] = useState<number>(91);
  const [eingabe, setzeEingabe] = useState(false);
  const [gewaehlt, waehle] = useState<string>();
  const alle = daten.sitzungen.get(u.id) ?? [], lage = uebungsTrend(alle, u, daten.gewicht, heute);
  const liste = tage ? alle.filter((x) => x.datum >= plusTage(heute, -tage)) : alle;
  const w = werte(liste, u, daten.gewicht), text = w && einheitVon(w.methode);
  const punkte = w ? liste.map((x, i) => ({ id: x.workoutId, datum: x.datum, wert: w.werte[i]!, hohl: !x.zaehlt })) : [];
  const jetzt = liste.find((x) => x.workoutId === gewaehlt) ?? liste.at(-1), punkt = punkte.find((p) => p.id === jetzt?.workoutId);
  const rekordSatz = besterSatz(alle.flatMap((x) => x.saetze), u), gesamt = werte(alle, u, daten.gewicht);
  const rekord = alle.find((x) => x.saetze.some((s) => s.id === rekordSatz?.id));
  const ziel = daten.ziele.find((z) => z.uebungId === u.id), tipp = rat(lage, alle);
  if (eingabe) return <ZielEingabe u={u} daten={daten} ziel={ziel} schliesse={() => setzeEingabe(false)} />;
  return (
    <Blatt key="verlauf" titel={u.name} schliesse={schliesse}>
      <p className="leise">{lage.trend ? <Marke urteil={lage.trend.urteil} text={`${prozentText(lage.trend.prozent)}, letzte 3 Einheiten gegen die 3 davor`} />
        : lage.grund === 'alt' ? 'Zuletzt vor mehr als sechs Wochen trainiert, deshalb kein Urteil.'
        : lage.grund === 'koerpergewicht' ? 'Für ein Urteil fehlt dein Körpergewicht. Trag es in der Analyse unter „Körperwerte“ ein.'
        : `Noch kein Urteil: ${lage.einheiten} von ${SCHWELLEN.einheitenJeVergleich * 2} Einheiten.`}</p>
      {tipp && <p className="absatz">{tipp}</p>}
      <div className="wahl umbruch" role="group" aria-label="Zeitraum">
        {ZEITRAUM.map(([n, t]) => <button key={n} aria-pressed={t === tage} onClick={() => setzeTage(t)}>{n}</button>)}
      </div>
      {!liste.length && <p className="leise">In diesem Zeitraum hast du die Übung nicht trainiert.</p>}
      {w && text && punkt && (
        <>
          <p className="grosswert">{text(punkt.wert)}</p>
          <Linie name={u.name} punkte={punkte} einheit={text} gewaehlt={punkt.id} waehle={waehle} />
          <p className="leise klein">{METHODE[w.methode]}{punkte.some((p) => p.hohl) ? ' Hohle Punkte sind leichtere Wochen oder unterwegs und zählen nicht für den Trend.' : ''}</p>
        </>
      )}
      {jetzt && <><h3>{tagKurz(jetzt.datum)}</h3><p>{jetzt.saetze.map((s) => satzText(s, u)).join(', ')}</p></>}
      {/* Beim Klimmzug mit Hilfe zählt das Körpergewicht mit, dafür wäre ein Ziel in kg missverständlich. */}
      {!u.hilfsgewicht && punkteVon(daten, u).length > 0 && <><h3>Ziel</h3>{ziel?.zielwert && <Zielzeile ziel={ziel} u={u} daten={daten} heute={heute} />}<button className="textknopf links" onClick={() => setzeEingabe(true)}>{ziel ? 'Ziel ändern' : 'Ziel setzen'}</button></>}
      {rekordSatz && (
        <>
          <h3>Bestleistungen</h3>
          <dl className="liste">
            <div><dt>{u.messart === 'gewicht' ? (u.hilfsgewicht ? 'Wenigste Hilfe' : 'Schwerster Satz') : 'Bester Satz'}</dt><dd><span>{satzText(rekordSatz, u)}</span>{rekord && <span className="klein">{tagKurz(rekord.datum)}</span>}</dd></div>
            {gesamt?.methode === 'maximalkraft' && <div><dt>Geschätzte Maximalkraft</dt><dd>{zahl(Math.max(...gesamt.werte), 1)} kg</dd></div>}
          </dl>
        </>
      )}
    </Blatt>
  );
}
