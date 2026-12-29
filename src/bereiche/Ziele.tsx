import { useState } from 'react';
import type { AnalyseDaten } from '../bausteine/analyse';
import { Blatt } from '../bausteine/Blatt';
import { Symbol } from '../bausteine/Symbol';
import { Tasten } from '../bausteine/Tasten';
import { db } from '../db/db';
import { entferneZiel, setzeZiel } from '../db/planer';
import type { Plan, Uebung, Ziel } from '../db/typen';
import { liesZahl, tippeZahl } from '../regeln/eingabe';
import { messpunkte, planEnde, planstand, prognoseText, zielprognose, type Planzeile } from '../regeln/prognose';
import { zahl } from '../regeln/text';
import { tagKurz } from '../regeln/datum';

export const wertText = (n: number, u: Pick<Uebung, 'messart'>) => `${zahl(n, u.messart === 'gewicht' ? 1 : 0)} ${u.messart === 'gewicht' ? 'kg' : u.messart === 'sekunden' ? 'Sek.' : 'Wdh.'}`;
export const punkteVon = (daten: AnalyseDaten, u: Uebung) => messpunkte(daten.sitzungen.get(u.id) ?? [], u, daten.gewicht);

/** Ziel einer Übung von Hand eingeben. */
export function ZielEingabe({ u, daten, ziel, schliesse }: { u: Uebung; daten: AnalyseDaten; ziel: Ziel | undefined; schliesse: () => void }) {
  const beste = Math.max(0, ...punkteVon(daten, u).map((p) => p.wert));
  const [text, setzeText] = useState(ziel?.zielwert ? zahl(ziel.zielwert) : '');
  const [frisch, setzeFrisch] = useState(true);
  const [fehler, setzeFehler] = useState(false);
  const wert = liesZahl(text), mitGewicht = u.messart === 'gewicht';
  const speichere = () => void setzeZiel(db, u.id, u.name, ziel?.startwert ?? beste, wert).then(schliesse, () => setzeFehler(true));
  return (
    <Blatt key="ziel" titel="Dein Ziel" schliesse={schliesse}>
      <p className="leise">{u.name}{mitGewicht ? ', Maximalkraft für eine Wiederholung' : u.messart === 'sekunden' ? ', längster Satz' : ', meiste Wiederholungen'}. Dein bester Wert: {wertText(beste, u)}.</p>
      <div className={`anzeige${frisch ? ' alt' : ''}`} aria-live="polite">{text || '0'}<small>{mitGewicht ? 'kg' : u.messart === 'sekunden' ? 'Sek.' : 'Wdh.'}</small></div>
      <p className="leise klein mitte zeilenhoch">{wert > 0 && wert <= beste ? 'Das hast du schon geschafft. Setz dir ein höheres Ziel.' : mitGewicht && wert > 0 ? `Entspricht etwa 5 Wiederholungen mit ${zahl(wert / (1 + 5 / 30), 0)} kg.` : ''}</p>
      <Tasten komma={mitGewicht} tippe={(t) => { setzeText(tippeZahl(frisch ? '' : text, t)); setzeFrisch(false); }} />
      {fehler && <p className="meldung fehler" role="alert">Das Ziel wurde nicht gespeichert. Tippe noch einmal.</p>}
      <button className="knopf" disabled={wert <= beste} onClick={speichere}>Ziel speichern</button>
      {ziel && <button className="textknopf" onClick={() => void entferneZiel(db, u.id).then(schliesse)}>Ziel entfernen</button>}
    </Blatt>
  );
}

export function Zielzeile({ ziel, u, daten, heute }: { ziel: Ziel; u: Uebung; daten: AnalyseDaten; heute: string }) {
  const punkte = punkteVon(daten, u), p = zielprognose(punkte, ziel.zielwert!, heute), start = ziel.startwert ?? 0;
  const beste = Math.max(start, ...punkte.map((x) => x.wert)), anteil = p.art === 'erreicht' ? 1 : Math.max(0, (beste - start) / (ziel.zielwert! - start));
  return (
    <span className="ziel">
      <span><b>{u.name}</b><span>{wertText(beste, u)}<span className="leise"> von {wertText(ziel.zielwert!, u)}</span></span></span>
      <span className="zielbalken" aria-hidden="true"><i style={{ width: `${Math.min(100, anteil * 100)}%` }} /></span>
      <span className={p.art === 'erreicht' ? 'marke besser' : 'leise klein'}>{p.art === 'erreicht' && <Symbol name="haken" />}{prognoseText(p, heute)}</span>
    </span>
  );
}

export function Zielkarte({ daten, heute, oeffne }: { daten: AnalyseDaten; heute: string; oeffne: (u: Uebung) => void }) {
  const ziele = daten.ziele.flatMap((z) => { const u = z.uebungId && daten.uebungen.get(z.uebungId); return u && z.zielwert ? [{ z, u }] : []; });
  return (
    <section className="karte">
      <h2>Deine Ziele</h2>
      {ziele.length ? <ul className="uebungsliste">{ziele.map(({ z, u }) => <li key={z.id}><button className="eintrag" onClick={() => oeffne(u)}><Zielzeile ziel={z} u={u} daten={daten} heute={heute} /></button></li>)}</ul>
        : <p className="leise">Öffne unter „Beine“, „Rücken“ und den anderen Bereichen eine trainierte Übung und tippe auf „Ziel setzen“. Dann steht hier, wann du es voraussichtlich erreichst.</p>}
    </section>
  );
}

/* ---------- Startwert, Prognose und Ergebnis ---------- */
function ergebnis(z: Planzeile): string {
  if (z.jetzt === undefined) return `Noch ${6 - z.einheiten} ${z.einheiten === 5 ? 'Einheit' : 'Einheiten'} bis zum Vergleich`;
  return `${z.jetzt >= z.start ? '+' : '−'}${zahl(Math.abs(z.jetzt / z.start - 1) * 100, 0)} %`;
}
/** Bis zu acht Übungen: erst die mit eigenem Ziel, dann die häufigsten. Bewusst nicht nach Erfolg sortiert. */
export function Planstand({ plan, daten, heute }: { plan: Plan; daten: AnalyseDaten; heute: string }) {
  const mitZiel = new Set(daten.ziele.map((z) => z.uebungId));
  const zeilen = planstand(plan, daten.sitzungen, daten.uebungen, daten.gewicht)
    .sort((a, b) => Number(mitZiel.has(b.uebung.id)) - Number(mitZiel.has(a.uebung.id))).slice(0, 8), fertig = planEnde(plan) < heute;
  if (!zeilen.length) return <p className="leise">{fertig ? 'In diesem Plan gab es zu wenige Einheiten für einen Vergleich.' : 'Nach drei Einheiten einer Übung steht hier ihr Startwert, nach sechs der Vergleich.'}</p>;
  return (
    <>
      <dl className="planstand">
        {zeilen.map((z) => {
          const p = z.prognose, t = (n: number) => wertText(n, z.uebung);
          return (
            <div key={z.uebung.id}>
              <dt>{z.uebung.name}<span className="leise klein">{ergebnis(z)}</span></dt>
              <dd><span><i>Start</i>{t(z.start)}</span><span><i>{fertig ? 'Ergebnis' : 'Jetzt'}</i>{z.jetzt === undefined ? 'offen' : t(z.jetzt)}</span><span><i>Prognose</i>{p ? `${zahl(p.von, 0)}–${t(Math.round(p.bis))}` : 'keine'}</span></dd>
            </div>
          );
        })}
      </dl>
      <p className="leise klein">Bei Gewichten die geschätzte Maximalkraft. Start und {fertig ? 'Ergebnis' : 'Jetzt'} sind der Schnitt aus drei Einheiten. Die Prognose gilt für das Planende am {tagKurz(planEnde(plan))} und wird einmal berechnet, sobald ein klarer Aufwärtstrend da ist.</p>
    </>
  );
}
