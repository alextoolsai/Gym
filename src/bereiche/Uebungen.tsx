import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Blatt } from '../bausteine/Blatt';
import { useUebungen } from '../bausteine/daten';
import { Symbol } from '../bausteine/Symbol';
import { GRUPPEN } from '../daten/uebungen';
import { db } from '../db/db';
import { letzteSaetze } from '../db/training';
import type { Uebung } from '../db/typen';
import { tagKurz } from '../regeln/datum';
import { satzText } from '../regeln/training';

const GERAETE = { langhantel: 'Langhantel', kurzhantel: 'Kurzhanteln', block: 'Gewichtsblock' } as const;

export function Anleitung({ u }: { u: Uebung }) {
  return (
    <dl className="anleitung">
      <dt>Ausgangsposition</dt><dd>{u.kurztext.ausgangsposition}</dd>
      <dt>Ausführung</dt><dd>{u.kurztext.ausfuehrung}</dd>
      <dt>Häufiger Fehler</dt><dd>{u.kurztext.fehler}</dd>
    </dl>
  );
}

function Detail({ u, schliesse }: { u: Uebung; schliesse: () => void }) {
  const letztes = useLiveQuery(() => letzteSaetze(db, u.id), [u.id]);
  return (
    <Blatt titel={u.name} schliesse={schliesse}>
      <p className="leise">{u.muskelgruppen.join(', ')}</p>
      <Anleitung u={u} />
      {letztes && <p className="absatz"><span className="leise">Zuletzt am {tagKurz(letztes.datum)}: </span>{letztes.saetze.map((s) => satzText(s, u)).join(', ')}</p>}
      {u.messart === 'gewicht' && !u.hilfsgewicht && (
        <>
          <h3>Womit trainierst du sie?</h3>
          <div className="wahl umbruch links" role="group" aria-label="Gerät">
            {(Object.keys(GERAETE) as (keyof typeof GERAETE)[]).map((g) => (
              <button key={g} aria-pressed={u.geraetetyp === g} onClick={() => void db.uebungen.update(u.id, { geraetetyp: g, equipment: [g === 'block' ? 'Maschine' : GERAETE[g]], ...(g === 'block' && !u.abstufungKg ? { abstufungKg: 5 } : {}) })}>{GERAETE[g]}</button>
            ))}
          </div>
        </>
      )}
    </Blatt>
  );
}

export function Uebungen() {
  const uebungen = useUebungen();
  const [offen, setzeOffen] = useState<string>();
  if (!uebungen) return null;
  const alle = [...uebungen.values()], gewaehlt = offen && uebungen.get(offen);
  return (
    <>
      <h1 className="titel">{alle.length} Übungen aus deinem Plan</h1>
      {GRUPPEN.map(([name, muskeln]) => (
        <section className="karte eng" key={name}>
          <h2>{name}</h2>
          <ul>
            {alle.filter((u) => muskeln.includes(u.muskelgruppen[0]!)).sort((a, b) => a.name.localeCompare(b.name, 'de')).map((u) => (
              <li key={u.id}><button className="eintrag" onClick={() => setzeOffen(u.id)}><span><b>{u.name}</b><span className="leise">{u.muskelgruppen[0]}, {u.equipment[0]}</span></span><Symbol name="vor" /></button></li>
            ))}
          </ul>
        </section>
      ))}
      {gewaehlt && <Detail u={gewaehlt} schliesse={() => setzeOffen(undefined)} />}
    </>
  );
}
