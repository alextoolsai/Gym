import { useEffect, useRef, useState } from 'react';
import { useAnalyse, type AnalyseDaten } from '../bausteine/analyse';
import { usePlan } from '../bausteine/daten';
import { Marke, prozentText, Wochensaeulen } from '../bausteine/Diagramme';
import { Figur } from '../bausteine/Figur';
import { Symbol } from '../bausteine/Symbol';
import { TEILBEREICHE, ZUSATZMUSKELN, type Teilbereich } from '../daten/uebungen';
import type { Lauf, Uebung } from '../db/typen';
import { bereichsurteil, letzteWochen, saetzeJeMuskel, type Bereichsurteil, type Lage } from '../regeln/analyse';
import { laufUrteil } from '../regeln/ausdauer';
import { plusTage, tageZwischen, tagKurz } from '../regeln/datum';
import { planEnde } from '../regeln/prognose';
import { SCHWELLEN } from '../regeln/schwellen';
import { zahl } from '../regeln/text';
import { Ausdauer } from './Ausdauer';
import { Koerperwerte } from './Koerperwerte';
import { Trainingstreue } from './Trainingstreue';
import { ANALYSEBEREICHE, type Analysebereich } from './typen';
import { Planstand, Zielkarte } from './Ziele';
import { UebungsVerlauf } from './UebungsVerlauf';

const NOETIG = SCHWELLEN.einheitenJeVergleich * 2;
const saetzeText = (n: number) => (n === 1 ? '1 Satz' : `${zahl(n, 1)} Sätze`);
const standText = (l: Lage | Bereichsurteil) => ('grund' in l && l.grund === 'alt' ? 'Zuletzt zu lange her' : 'grund' in l && l.grund === 'koerpergewicht' ? 'Körpergewicht fehlt' : `${l.einheiten} von ${NOETIG} Einheiten`);

export function urteilstitel(b: Bereichsurteil): string {
  return b.trend ? { besser: 'Du wirst stärker', stabil: 'Deine Kraft ist stabil', schlechter: 'Deine Kraft lässt nach' }[b.trend.urteil] : 'Noch kein Urteil';
}
export function begruendung(b: Bereichsurteil, ganz = false): string {
  if (b.trend) {
    const t = b.treiber;
    return `Im Schnitt ${prozentText(b.trend.prozent)}.${t ? ` ${b.trend.urteil === 'besser' ? 'Größter Zuwachs' : 'Größter Rückgang'}: ${t.name}, ${prozentText(t.prozent)}.` : ''}`;
  }
  if (!b.einheiten) return `Ein Urteil gibt es ab ${NOETIG} Einheiten einer Übung${ganz ? ` bei mindestens ${SCHWELLEN.uebungenFuerGesamturteil} Übungen` : ''}.`;
  if (ganz && b.mitTrend) return `${b.mitTrend} von ${SCHWELLEN.uebungenFuerGesamturteil} nötigen Übungen haben schon einen Trend.`;
  return b.einheiten < NOETIG ? `Bisher ${b.einheiten} von ${NOETIG} Einheiten bei deiner häufigsten Übung.` : 'Die letzten Einheiten liegen zu lange zurück oder lassen sich nicht vergleichen.';
}

function Ganz({ daten, heute, waehle }: { daten: AnalyseDaten; heute: string; waehle: (k: Analysebereich) => void }) {
  const lauf = laufUrteil(daten.laeufe, heute), stand = usePlan(), plan = stand?.plan;
  // In den ersten vier Wochen eines neuen Plans bleibt das Ergebnis des vorigen sichtbar.
  const voriger = plan && tageZwischen(plan.startdatum, heute) < 28 ? stand?.plaene.find((p) => plusTage(planEnde(p), 1) === plan.startdatum && p.startdatum <= heute) : undefined;
  const [offen, setzeOffen] = useState<Uebung>();
  return (
    <>
      <h1 className="titel mitte">{urteilstitel(daten.ganz)}</h1>
      <p className="mitte unterzeile leise">{begruendung(daten.ganz, true)}</p>
      <section className="karte">
        <h2>Trainiert in 7 Tagen</h2>
        <Figur saetze={saetzeJeMuskel(daten.sitzungen, daten.uebungen, plusTage(heute, -6), heute)} />
        <ul className="uebungsliste">
          {(Object.keys(TEILBEREICHE) as Teilbereich[]).map((k) => {
            const b = daten.teile[k];
            return <li key={k}><button className="eintrag" onClick={() => waehle(k)}><b>{TEILBEREICHE[k].name}</b><span className="rechts">{b.trend ? <Marke urteil={b.trend.urteil} text={prozentText(b.trend.prozent)} /> : <span className="leise klein">{standText(b)}</span>}<Symbol name="vor" /></span></button></li>;
          })}
          <li><button className="eintrag" onClick={() => waehle('ausdauer')}><b>Ausdauer</b><span className="rechts">{lauf ? <Marke urteil={lauf.urteil} text={prozentText(lauf.prozent)} /> : <span className="leise klein">{daten.laeufe.length === 1 ? '1 Lauf' : `${daten.laeufe.length} Läufe`}</span>}<Symbol name="vor" /></span></button></li>
        </ul>
      </section>
      <Zielkarte daten={daten} heute={heute} oeffne={setzeOffen} />
      {plan && plan.startdatum <= heute && <section className="karte"><h2>Dein Plan bis {tagKurz(planEnde(plan))}</h2><Planstand plan={plan} daten={daten} heute={heute} /></section>}
      {voriger && plan && plan.startdatum <= heute && <section className="karte"><h2>Ergebnis des letzten Plans</h2><Planstand plan={voriger} daten={daten} heute={heute} /></section>}
      <Trainingstreue heute={heute} />
      <Koerperwerte messwerte={daten.messwerte} heute={heute} />
      {offen && <UebungsVerlauf u={offen} daten={daten} heute={heute} schliesse={() => setzeOffen(undefined)} />}
    </>
  );
}

function Teil({ k, daten, heute }: { k: Teilbereich; daten: AnalyseDaten; heute: string }) {
  const [offen, setzeOffen] = useState<Uebung>();
  const b = daten.teile[k], lagen = daten.im(k), alleMuskeln: readonly string[] = TEILBEREICHE[k].muskeln;
  const wochen = letzteWochen(heute, 8).map((mo) => saetzeJeMuskel(daten.sitzungen, daten.uebungen, mo, plusTage(mo, 6)));
  const muskeln = alleMuskeln.filter((m) => !ZUSATZMUSKELN.includes(m) || wochen.some((w) => w.has(m)));
  const hoechstens = Math.max(1, ...wochen.flatMap((w) => muskeln.map((m) => w.get(m) ?? 0)));
  return (
    <>
      <h1 className="titel mitte">{TEILBEREICHE[k].name}: {b.trend ? { besser: 'stärker', stabil: 'stabil', schlechter: 'schwächer' }[b.trend.urteil] : 'noch zu wenig Daten'}</h1>
      <p className="mitte unterzeile leise">{begruendung(b)}</p>
      <section className="karte">
        <h2>Sätze pro Woche</h2>
        <ul className="muskeln">
          {muskeln.map((m) => {
            const t = bereichsurteil(lagen.filter((x) => x.uebung.muskelgruppen[0] === m)).trend;
            return (
              <li key={m}>
                <span><b>{m}</b><span className="leise klein">{saetzeText(wochen.at(-1)!.get(m) ?? 0)} diese Woche</span>{t && <span className="klein"><Marke urteil={t.urteil} text={prozentText(t.prozent)} /></span>}</span>
                <Wochensaeulen name={m} werte={wochen.map((w) => w.get(m) ?? 0)} text={saetzeText} hoechstens={hoechstens} />
              </li>
            );
          })}
        </ul>
        <p className="leise klein">Letzte 8 Wochen. Muskeln, die nur mitarbeiten, zählen halb.</p>
      </section>
      <section className="karte">
        <h2>Übungen</h2>
        {lagen.length ? (
          <ul className="uebungsliste">
            {lagen.map(({ uebung, lage }) => (
              <li key={uebung.id}><button className="eintrag" onClick={() => setzeOffen(uebung)}><b>{uebung.name}</b><span className="rechts">{lage.trend ? <Marke urteil={lage.trend.urteil} text={prozentText(lage.trend.prozent)} /> : <span className="leise klein">{standText(lage)}</span>}<Symbol name="vor" /></span></button></li>
            ))}
          </ul>
        ) : <p className="leise">Hier stehen deine Übungen, sobald du die erste trainiert hast.</p>}
      </section>
      {offen && <UebungsVerlauf u={offen} daten={daten} heute={heute} schliesse={() => setzeOffen(undefined)} />}
    </>
  );
}

export function Analyse({ heute, bereich, setzeBereich, oeffneLauf }: { heute: string; bereich: Analysebereich; setzeBereich: (k: Analysebereich) => void; oeffneLauf: (l: Lauf) => void }) {
  const daten = useAnalyse(heute), leiste = useRef<HTMLDivElement>(null), da = !!daten;
  useEffect(() => {
    const l = leiste.current, b = l?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (l && b) l.scrollTo({ left: b.offsetLeft - (l.clientWidth - b.offsetWidth) / 2 });
    l?.closest('.app')?.scrollTo(0, 0);
  }, [bereich, da]);
  if (!daten) return null;
  return (
    <>
      <div className="wahl schieben" role="group" aria-label="Bereich" ref={leiste}>
        {(Object.keys(ANALYSEBEREICHE) as Analysebereich[]).map((k) => <button key={k} aria-pressed={k === bereich} onClick={() => setzeBereich(k)}>{ANALYSEBEREICHE[k]}</button>)}
      </div>
      {bereich === 'ganz' ? <Ganz daten={daten} heute={heute} waehle={setzeBereich} />
        : bereich === 'ausdauer' ? <Ausdauer daten={daten} heute={heute} oeffneLauf={oeffneLauf} />
        : <Teil key={bereich} k={bereich} daten={daten} heute={heute} />}
    </>
  );
}
