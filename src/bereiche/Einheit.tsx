import { useLiveQuery } from 'dexie-react-hooks';
import { useAnalyse } from '../bausteine/analyse';
import { Blatt } from '../bausteine/Blatt';
import { useEinstellungen, useProfil, useUebungen } from '../bausteine/daten';
import { Loeschen } from '../bausteine/Loeschen';
import { Symbol } from '../bausteine/Symbol';
import { Unterwegs } from '../bausteine/Unterwegs';
import { fuerUnterwegs } from '../regeln/uebungen';
import { Zusammenfassung } from '../bausteine/Zusammenfassung';
import { db } from '../db/db';
import { laufendesWorkout, loescheWorkout, nimmAusfallZurueck, verschiebe } from '../db/training';
import { montagVon, plusTage, TAGE, tagKurz, tagName } from '../regeln/datum';
import { startgewicht } from '../regeln/profil';
import { dauer, zahl } from '../regeln/text';
import { GRUENDE } from '../regeln/treue';
import { empfehle } from '../regeln/steigerung';
import { laufHinweis, laufText, vorgabeText } from '../regeln/training';
import type { UebungsVorgabe } from '../db/typen';
import type { Aktionen } from './typen';

/** Details zu einer Planeinheit: Inhalt, Tag wechseln, starten oder Ergebnis ansehen. */
export function Einheit({ id, schliesse, starte, setzeFort, trageLaufEin, trageAusfallEin, bearbeite, heute }: Aktionen & { id: string; heute: string; schliesse: () => void }) {
  const uebungen = useUebungen(), geraet = useEinstellungen(), profil = useProfil(heute), unterwegs = geraet?.unterwegs, daten = useAnalyse(heute);
  const d = useLiveQuery(async () => ({
    e: await db.planeinheiten.get(id),
    workout: (await db.workouts.where('planeinheitId').equals(id).toArray()).find((w) => w.status === 'abgeschlossen'),
    lauf: (await db.laeufe.toArray()).find((l) => l.planeinheitId === id),
    offen: await laufendesWorkout(db),
  }), [id]);
  if (!d || !uebungen) return null;
  const { e, workout, lauf, offen } = d;
  if (!e) return null;
  const montag = montagVon(e.datum);
  // Gewicht fürs nächste Mal, sobald die Übung schon einmal dran war.
  const vorschlag = (v: UebungsVorgabe) => {
    const u = uebungen.get(v.uebungId), verlauf = daten?.sitzungen.get(v.uebungId);
    const r = u?.messart === 'gewicht' && verlauf && geraet ? empfehle({ u, vorgabe: v, verlauf, heute: e.datum < heute ? heute : e.datum, leichter: e.leichter, geraet }) : undefined;
    const kg = r?.saetze[0]?.gewichtKg;
    const einstieg = kg === undefined && u && profil && geraet && !verlauf?.length ? startgewicht(u, profil, v.bis, geraet) : undefined;
    if (einstieg !== undefined) return <span className="leise klein block">Einstieg mit {zahl(einstieg)} kg{u!.hilfsgewicht ? ' Hilfe' : ''}</span>;
    return kg === undefined ? null : <span className="leise klein block">{zahl(kg)} kg{u?.hilfsgewicht ? ' Hilfe' : ''}{r!.art === 'steigern' ? ', gesteigert' : r!.art === 'senken' || r!.art === 'pause' ? ', leichter' : ''}</span>;
  };

  if (workout) return (
    <Blatt titel={e.titel} schliesse={schliesse}>
      <p className="leise">{tagName(workout.datum)}, {tagKurz(workout.datum)}</p>
      <Zusammenfassung workout={workout} />
      <Loeschen was="Workout" loesche={() => void loescheWorkout(db, workout.id)} />
    </Blatt>
  );
  if (lauf) return (
    <Blatt titel={e.titel} schliesse={schliesse}>
      <p className="leise">{tagName(lauf.datum)}, {tagKurz(lauf.datum)}</p>
      <dl className="liste"><div><dt>Strecke</dt><dd>{zahl(lauf.distanzKm)} km</dd></div><div><dt>Zeit</dt><dd>{dauer(lauf.dauerSek)}</dd></div><div><dt>Tempo</dt><dd>{dauer(lauf.paceSekProKm)} Min./km</dd></div></dl>
      <button className="knopf zweit" onClick={() => trageLaufEin({ einheit: e, lauf })}>Ändern</button>
    </Blatt>
  );
  if (e.ausfall) return (
    <Blatt titel={e.titel} schliesse={schliesse}>
      <p className="leise">{tagName(e.datum)}, {tagKurz(e.datum)}</p>
      <p className="meldung"><Symbol name="pause" /><span>Fällt aus: {GRUENDE[e.ausfall.grund]}{e.ausfall.notiz ? `, ${e.ausfall.notiz}` : ''}</span></p>
      <button className="knopf zweit" onClick={() => trageAusfallEin(e)}>Grund ändern</button>
      <button className="textknopf" onClick={() => void nimmAusfallZurueck(db, e.id)}>Findet doch statt</button>
    </Blatt>
  );
  return (
    <Blatt titel={e.titel} schliesse={schliesse}>
      <p className="leise">{tagName(e.datum)}, {tagKurz(e.datum)}{e.leichter ? '. Leichtere Woche mit weniger Umfang.' : ''}</p>
      {e.lauf ? (
        <div className="absatz"><p className="gross">{laufText(e.lauf)}</p>{laufHinweis(e.lauf) && <p className="leise">{laufHinweis(e.lauf)}</p>}</div>
      ) : (
        <dl className="liste">{(unterwegs ? fuerUnterwegs(e.uebungen, uebungen) : e.uebungen).map((v) => <div key={v.uebungId}><dt>{uebungen.get(v.uebungId)?.name}{vorschlag(v)}</dt><dd>{vorgabeText(v, uebungen.get(v.uebungId))}</dd></div>)}</dl>
      )}
      {!e.lauf && <Unterwegs />}
      <h3>Anderer Tag</h3>
      <div className="tagwahl" role="group" aria-label="Tag wählen">
        {TAGE.map((name, i) => {
          const tag = plusTage(montag, i);
          return <button key={name} aria-label={name} aria-pressed={tag === e.datum} disabled={tag < heute && tag !== e.datum} onClick={() => void verschiebe(db, e.id, tag, heute)}>{name.slice(0, 2)}</button>;
        })}
      </div>
      <p className="leise klein">Liegt an dem Tag schon etwas Offenes, tauschen beide den Platz.</p>
      {offen && !e.lauf ? (
        <>
          <p className="meldung"><Symbol name="achtung" /><span>„{offen.titel}“ läuft noch. Beende es zuerst.</span></p>
          <button className="knopf" onClick={() => setzeFort(offen.id)}>Laufendes Workout öffnen</button>
        </>
      ) : <button className="knopf" onClick={() => starte(e)}>{e.lauf ? 'Lauf eintragen' : 'Starten'}</button>}
      <div className="nebeneinander">
        {offen?.planeinheitId !== e.id && <button className="textknopf" onClick={() => bearbeite({ einheit: e })}>Anpassen</button>}
        <button className="textknopf" onClick={() => trageAusfallEin(e)}>Fällt aus</button>
      </div>
    </Blatt>
  );
}
