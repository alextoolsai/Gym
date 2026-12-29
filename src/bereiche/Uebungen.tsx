import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Blatt } from '../bausteine/Blatt';
import { useUebungen } from '../bausteine/daten';
import { Uebungssuche } from '../bausteine/Uebungssuche';
import { db } from '../db/db';
import { letzteSaetze } from '../db/training';
import type { Uebung } from '../db/typen';
import { tagKurz } from '../regeln/datum';
import { satzText } from '../regeln/training';
import { NIVEAUS } from '../regeln/uebungen';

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

function Detail({ u, alternative, zeige, schliesse }: { u: Uebung; alternative: Uebung | undefined; zeige: (id: string) => void; schliesse: () => void }) {
  const letztes = useLiveQuery(() => letzteSaetze(db, u.id), [u.id]);
  return (
    <Blatt titel={u.name} schliesse={schliesse}>
      <p className="leise">{u.muskelgruppen.join(', ')}</p>
      <p className="leise">{u.equipment[0]}, Niveau: {NIVEAUS[u.niveau]}</p>
      <Anleitung u={u} />
      {alternative && <><h3>Ohne Geräte</h3><button className="textknopf links" onClick={() => zeige(alternative.id)}>{alternative.name}</button></>}
      {letztes && <p className="absatz"><span className="leise">Zuletzt am {tagKurz(letztes.datum)}: </span>{letztes.saetze.map((s) => satzText(s, u)).join(', ')}</p>}
      {u.messart === 'gewicht' && !u.hilfsgewicht && u.equipment[0] !== 'Kettlebell' && (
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
  const gewaehlt = offen && uebungen.get(offen);
  return (
    <>
      <h1 className="titel">Übungen</h1>
      <Uebungssuche uebungen={[...uebungen.values()]} waehle={(u) => setzeOffen(u.id)} symbol="vor" offen="muskel" />
      {gewaehlt && <Detail u={gewaehlt} alternative={gewaehlt.alternativeUnterwegsId ? uebungen.get(gewaehlt.alternativeUnterwegsId) : undefined} zeige={setzeOffen} key={gewaehlt.id} schliesse={() => setzeOffen(undefined)} />}
    </>
  );
}
