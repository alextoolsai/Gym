import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Blatt } from '../bausteine/Blatt';
import { usePlan, useUebungen } from '../bausteine/daten';
import { Symbol } from '../bausteine/Symbol';
import { db } from '../db/db';
import { uebernimmPlan } from '../db/planer';
import type { Planwunsch } from '../db/typen';
import { montagVon, plusTage, TAGE, tagKurz } from '../regeln/datum';
import { HAUPTZIELE, laufKm, LAUFZEITEN, MINUTEN, NEBENZIELE, STANDARDWUNSCH, startKm, TAGE_GRENZEN, wochenVorlage, type Vorlageneinheit } from '../regeln/planer';
import { schwereBeine, standardVorgabe } from '../regeln/planung';
import { planEnde } from '../regeln/prognose';
import { SCHWELLEN } from '../regeln/schwellen';
import { zahl } from '../regeln/text';
import { geschaetzteMinuten, vorgabeText } from '../regeln/training';
import { Uebungswahl } from './Uebungswahl';

type Neben = Planwunsch['neben'][number];

/** In drei Schritten zum neuen Plan: Ziele, Zeit, Vorschlag. Gespeichert wird erst ganz am Ende. */
export function Planer({ heute, schliesse }: { heute: string; schliesse: () => void }) {
  const stand = usePlan(), uebungen = useUebungen(), laeufe = useLiveQuery(() => db.laeufe.toArray());
  const [eigen, setzeEigen] = useState<Planwunsch>();
  const [woche, setzeWoche] = useState<Vorlageneinheit[]>();
  const [schritt, setzeSchritt] = useState<1 | 2 | 3>(1);
  const [offen, setzeOffen] = useState<number>();
  const [tausch, setzeTausch] = useState<{ tag: number; id: string }>();
  const [fehler, setzeFehler] = useState(false);
  const [arbeitet, setzeArbeitet] = useState(false);
  if (!stand || !uebungen || !laeufe) return null;

  const letzter = [...stand.plaene].sort((a, b) => a.startdatum.localeCompare(b.startdatum)).at(-1);
  const w = eigen ?? letzter?.wunsch ?? { ...STANDARDWUNSCH, ...(letzter ? { lauftage: letzter.lauftage } : {}) };
  const setze = (neu: Partial<Planwunsch>) => setzeEigen({ ...w, ...neu });
  const naechster = plusTage(montagVon(heute), 7), ende = letzter && planEnde(letzter), laeuft = !!ende && ende >= heute;
  const danach = ende && plusTage(ende, 1) > naechster ? plusTage(ende, 1) : undefined;

  if (tausch && woche) {
    const statt = uebungen.get(tausch.id), e = woche.find((x) => x.tag === tausch.tag)!;
    return (
      <Blatt key="tausch" titel={`Statt ${statt?.name}`} schliesse={() => setzeTausch(undefined)}>
        <Uebungswahl statt={statt} ohne={e.uebungen.map((v) => v.uebungId)} waehle={(u) => {
          setzeWoche(woche.map((x) => (x === e ? { ...x, uebungen: x.uebungen.map((v) => (v.uebungId === tausch.id ? { ...standardVorgabe(u), ...(u.art === statt?.art ? { saetze: v.saetze } : {}) } : v)) } : x)));
          setzeTausch(undefined);
        }} />
      </Blatt>
    );
  }

  if (schritt === 1) return (
    <Blatt key="1" titel="Was ist dein Ziel?" schliesse={schliesse}>
      <div className="ziele" role="group" aria-label="Hauptziel">
        {(Object.keys(HAUPTZIELE) as Planwunsch['haupt'][]).map((k) => (
          <button key={k} aria-pressed={w.haupt === k} onClick={() => setze({ haupt: k, neben: w.neben.filter((n) => k !== 'muskelaufbau' || n !== 'muskelaufbau') })}>
            <span><b>{HAUPTZIELE[k][0]}</b><span className="leise klein">{HAUPTZIELE[k][1]}</span></span>{w.haupt === k && <Symbol name="haken" />}
          </button>
        ))}
      </div>
      <h3>Außerdem wichtig<span className="leise nebenbei">bis zu zwei</span></h3>
      <div className="auswahlknoepfe links" role="group" aria-label="Nebenziele">
        {(Object.keys(NEBENZIELE) as Neben[]).filter((n) => w.haupt !== 'muskelaufbau' || n !== 'muskelaufbau').map((n) => {
          const an = w.neben.includes(n);
          return <button key={n} aria-pressed={an} disabled={!an && w.neben.length >= 2} onClick={() => setze({ neben: an ? w.neben.filter((x) => x !== n) : [...w.neben, n] })}>{NEBENZIELE[n]}</button>;
        })}
      </div>
      {w.neben.includes('laufleistung') && <p className="leise absatz">In der letzten Woche steht dann ein Testlauf. Lass ihn aus, wenn deine Knie schmerzen.</p>}
      <button className="knopf" onClick={() => setzeSchritt(2)}>Weiter</button>
    </Blatt>
  );

  if (schritt === 2) {
    const [min, max] = TAGE_GRENZEN.kraft, passt = w.krafttage.length >= min && w.krafttage.length <= max;
    const schalte = (feld: 'krafttage' | 'lauftage', tag: number) => {
      const anderes = feld === 'krafttage' ? 'lauftage' : 'krafttage', liste = w[feld];
      // Ein Tag ist entweder Kraft- oder Lauftag.
      setze({ [feld]: liste.includes(tag) ? liste.filter((t) => t !== tag) : [...liste, tag].sort((a, b) => a - b), [anderes]: w[anderes].filter((t) => t !== tag) });
    };
    const tagwahl = (feld: 'krafttage' | 'lauftage', name: string, hoechstens: number) => (
      <div className="tagwahl" role="group" aria-label={name}>
        {TAGE.map((t, i) => { const an = w[feld].includes(i); return <button key={t} aria-label={t} aria-pressed={an} disabled={!an && w[feld].length >= hoechstens} onClick={() => schalte(feld, i)}>{t.slice(0, 2)}</button>; })}
      </div>
    );
    return (
      <Blatt key="2" titel="Wie viel Zeit hast du?" schliesse={schliesse}>
        <h3>Laufzeit in Monaten</h3>
        <div className="auswahlknoepfe vier" role="group" aria-label="Laufzeit">{LAUFZEITEN.map(([n, name]) => <button key={n} aria-label={n === 4 ? '1 Monat' : `${name} Monate`} aria-pressed={w.wochen === n} onClick={() => setze({ wochen: n })}>{name}</button>)}</div>
        <h3>Krafttage<span className="leise nebenbei">{min} bis {max}</span></h3>
        {tagwahl('krafttage', 'Krafttage', max)}
        <h3>Lauftage<span className="leise nebenbei">höchstens {TAGE_GRENZEN.lauf[1]}</span></h3>
        {tagwahl('lauftage', 'Lauftage', TAGE_GRENZEN.lauf[1])}
        {w.lauftage.length > 1 && <p className="meldung"><Symbol name="achtung" /><span>Für deine Knie war ein Lauf pro Woche vorgesehen. Nimm zwei nur, wenn du seit Wochen schmerzfrei läufst.</span></p>}
        <h3>Minuten pro Krafteinheit</h3>
        <div className="auswahlknoepfe vier" role="group" aria-label="Zeit pro Krafteinheit">{MINUTEN.map((n) => <button key={n} aria-pressed={w.minuten === n} aria-label={`${n} Minuten`} onClick={() => setze({ minuten: n })}>{n}</button>)}</div>
        {!passt && <p className="leise absatz">Wähle mindestens {min} Krafttage.</p>}
        <button className="knopf" disabled={!passt} onClick={() => { setzeWoche(wochenVorlage(w, uebungen)); setzeOffen(undefined); setzeSchritt(3); }}>Vorschlag ansehen</button>
        <button className="textknopf" onClick={() => setzeSchritt(1)}>Zurück</button>
      </Blatt>
    );
  }

  if (!woche) return null;
  const km = laufKm(w.wochen, startKm(laeufe, heute)), leichte = Math.floor(w.wochen / SCHWELLEN.leichtereWocheAlle);
  const vorLauf = woche.find((e) => w.lauftage.includes((e.tag + 1) % 7) && schwereBeine({ typ: 'kraft', titel: e.titel, uebungen: e.uebungen, leichter: false }));
  const uebernimm = (montag: string) => {
    setzeArbeitet(true);
    setzeFehler(false);
    void uebernimmPlan(db, { wunsch: w, woche, montag, heute }).then(schliesse, () => { setzeFehler(true); setzeArbeitet(false); });
  };
  return (
    <Blatt key="3" titel="Dein Vorschlag" schliesse={schliesse}>
      <p className="leise">{HAUPTZIELE[w.haupt][0]}{w.neben.length ? `, dazu ${w.neben.map((n) => NEBENZIELE[n]).join(' und ')}` : ''}. {w.wochen} Wochen, davon {leichte === 1 ? 'eine leichter' : `${leichte} leichter`}.</p>
      <ul className="uebungsliste absatz">
        {[
          ...woche.map((e, i) => ({ tag: e.tag, zeile: (
          <li key={e.tag} className={offen === i ? 'offen' : undefined}>
            <button className="eintrag" aria-expanded={offen === i} onClick={() => setzeOffen(offen === i ? undefined : i)}><span><b>{TAGE[e.tag]}: {e.titel}</b><span className="leise">{e.uebungen.length} Übungen, etwa {geschaetzteMinuten(e.uebungen, uebungen)} Min.</span></span><Symbol name="runter" /></button>
            {offen === i && <ul className="feinheiten tauschliste">{e.uebungen.map((v) => (
              <li key={v.uebungId}><span>{uebungen.get(v.uebungId)?.name}<span className="leise klein">{vorgabeText(v, uebungen.get(v.uebungId))}</span></span><button aria-label={`${uebungen.get(v.uebungId)?.name} tauschen`} onClick={() => setzeTausch({ tag: e.tag, id: v.uebungId })}>Tauschen</button></li>
            ))}</ul>}
          </li>
        ) })),
          ...w.lauftage.map((t, i) => ({ tag: t, zeile: <li key={t}><div className="eintrag"><span><b>{TAGE[t]}: {i < w.lauftage.length - 1 ? 'Kurzer Lauf' : 'Lockerer Lauf'}</b><span className="leise">{i < w.lauftage.length - 1 ? 'Etwas mehr als halb so lang' : `Von ${zahl(km[0]!)} auf ${zahl(Math.max(...km))} km`}</span></span></div></li> })),
        ].sort((a, b) => a.tag - b.tag).map((x) => x.zeile)}
      </ul>
      {vorLauf && <p className="meldung"><Symbol name="achtung" /><span>„{vorLauf.titel}“ liegt am Tag vor einem Lauf. Mit einem anderen Lauf- oder Krafttag haben deine Knie mehr Abstand.</span></p>}
      {fehler && <p className="meldung fehler" role="alert">Der Plan wurde nicht gespeichert. Tippe noch einmal.</p>}
      {danach ? (
        <>
          <button className="knopf" disabled={arbeitet} onClick={() => uebernimm(danach)}>Nach dem jetzigen, ab {tagKurz(danach)}</button>
          <button className="knopf zweit" disabled={arbeitet} onClick={() => uebernimm(naechster)}>Ersetzen, ab {tagKurz(naechster)}</button>
          <p className="leise klein">Beim Ersetzen entfallen deine geplanten Einheiten ab {tagKurz(naechster)}, auch angepasste. Alles, was du trainiert hast, bleibt.</p>
        </>
      ) : (
        <>
          {!laeuft && <button className="knopf" disabled={arbeitet} onClick={() => uebernimm(montagVon(heute))}>Diese Woche starten</button>}
          <button className={`knopf${laeuft ? '' : ' zweit'}`} disabled={arbeitet} onClick={() => uebernimm(naechster)}>Ab Montag, {tagKurz(naechster)}</button>
        </>
      )}
      <button className="textknopf" onClick={() => setzeSchritt(2)}>Zurück</button>
    </Blatt>
  );
}
