import { useEffect, useRef, useState } from 'react';
import type { Uebung } from '../db/typen';
import { ABSCHNITTE, abschnittVon, ARTEN, BEWEGLICH, filtere, GERAETE, geraetVon, NIVEAUS, type Filter, type Geraet } from '../regeln/uebungen';
import { Muskelwahl } from './Figur';
import { Symbol, type SymbolName } from './Symbol';

type Feld = 'muskel' | 'geraet' | 'art' | 'niveau';
const FELDER: [Feld, string][] = [['muskel', 'Muskel'], ['geraet', 'Gerät'], ['art', 'Art'], ['niveau', 'Niveau']];

/** Suche, Filter und Trefferliste. `vorrang` stellt einen Abschnitt nach oben, zum Beispiel beim Tauschen. */
export function Uebungssuche({ uebungen, waehle, symbol, vorrang, start, offen: anfangs }: {
  uebungen: Uebung[]; waehle: (u: Uebung) => void; symbol: SymbolName; vorrang?: string | undefined; start?: Partial<Filter>; offen?: Feld;
}) {
  const [f, setzeF] = useState<Filter>({ suche: '', ...start });
  const [offen, setzeOffen] = useState<Feld | undefined>(anfangs);
  // Nach einem Tipp auf die Figur rückt der passende Knopf ins Bild.
  const knoepfe = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const r = knoepfe.current, b = r?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (r && b) r.scrollTo({ left: b.offsetLeft - r.offsetLeft - (r.clientWidth - b.offsetWidth) / 2 });
  }, [f.muskel, offen]);
  const muskeln = [...new Set(uebungen.flatMap((u) => u.muskelgruppen))].filter((m) => m !== 'Herz und Kreislauf').sort((a, b) => a.localeCompare(b, 'de'));
  const werte: Record<Feld, [string, string][]> = {
    muskel: muskeln.map((m) => [m, m]), geraet: GERAETE.filter((g) => uebungen.some((u) => geraetVon(u) === g)).map((g: Geraet) => [g, g]),
    art: Object.entries(ARTEN), niveau: Object.entries(NIVEAUS),
  };
  // Nochmal antippen hebt die Auswahl auf.
  const setze = (feld: Feld, wert: string) => setzeF(({ [feld]: alt, ...rest }) => (alt === wert ? rest : { ...rest, [feld]: wert }) as Filter);
  const treffer = filtere(uebungen, f), gefiltert = !!f.suche.trim() || FELDER.some(([k]) => f[k]);
  const abschnitte = [...ABSCHNITTE].sort((a, b) => Number(b === vorrang) - Number(a === vorrang));
  return (
    <>
      <div className="suche">
        <input className="textfeld" type="text" inputMode="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" placeholder="Übung suchen" aria-label="Übung suchen" value={f.suche} onChange={(e) => setzeF({ ...f, suche: e.target.value })} />
        {f.suche && <button aria-label="Suche leeren" onClick={() => setzeF({ ...f, suche: '' })}><Symbol name="zu" /></button>}
      </div>
      <div className="filter" role="group" aria-label="Filter">
        {FELDER.map(([k, name]) => {
          const wert = f[k] && werte[k].find(([w]) => w === f[k])?.[1];
          return <button key={k} className={wert ? 'aktiv' : undefined} aria-expanded={offen === k} aria-label={wert ? `${name}: ${wert}` : name} onClick={() => setzeOffen(offen === k ? undefined : k)}><span>{wert ?? name}</span><Symbol name={offen === k ? 'hoch' : 'runter'} /></button>;
        })}
      </div>
      {offen && (
        <div className="filterfeld">
          {offen === 'muskel' && <Muskelwahl gewaehlt={f.muskel} waehle={(m) => setze('muskel', m)} />}
          <div className={`auswahlknoepfe${offen === 'muskel' ? ' reihe' : ''}`} ref={knoepfe} role="group" aria-label={FELDER.find(([k]) => k === offen)![1]}>
            {werte[offen].map(([wert, name]) => <button key={wert} aria-pressed={f[offen] === wert} onClick={() => setze(offen, wert)}>{name}</button>)}
          </div>
        </div>
      )}
      <p className="treffer leise klein" role="status"><span>{treffer.length === 1 ? '1 Übung' : `${treffer.length} Übungen`}</span>{gefiltert && treffer.length > 0 && <button onClick={() => setzeF({ suche: '' })}>Zurücksetzen</button>}</p>
      {!treffer.length && <div className="karte"><p>Keine Übung passt zu deiner Auswahl.</p><button className="knopf zweit" onClick={() => setzeF({ suche: '' })}>Filter zurücksetzen</button></div>}
      {abschnitte.map((name) => {
        const liste = treffer.filter((u) => abschnittVon(u) === name);
        return liste.length > 0 && (
          <section className="karte eng abschnitt" key={name}>
            <h2>{name}</h2>
            <ul>{liste.map((u) => <li key={u.id}><button className="eintrag" onClick={() => waehle(u)}><span><b>{u.name}</b><span className="leise">{u.muskelgruppen[0]}{name === BEWEGLICH ? '' : `, ${u.equipment[0]}`}</span></span><Symbol name={symbol} /></button></li>)}</ul>
          </section>
        );
      })}
    </>
  );
}
