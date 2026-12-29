import { useState } from 'react';
import type { AnalyseDaten } from '../bausteine/analyse';
import { Blatt } from '../bausteine/Blatt';
import { usePlan } from '../bausteine/daten';
import { Marke, prozentText } from '../bausteine/Diagramme';
import { Symbol } from '../bausteine/Symbol';
import { tagKurz, wochentag } from '../regeln/datum';
import { fazit, grenzen, hatInhalt, naechsterSchritt, rueckblick, type Rueckblick as Daten, type Zeitraum } from '../regeln/rueckblick';
import { zahl } from '../regeln/text';
import { GRUENDE } from '../regeln/treue';
import { wertText } from './Ziele';

const name = (art: Zeitraum, von: string, bis: string) => (art === 'woche' ? `${tagKurz(von)} bis ${tagKurz(bis)}` : new Date(`${von}T12:00:00Z`).toLocaleDateString('de-DE', { month: 'long', year: 'numeric', timeZone: 'UTC' }));
const stunden = (min: number) => (min < 60 ? `${min} Min.` : `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')} Std.`);

function Inhalt({ r }: { r: Daten }) {
  const schritt = naechsterSchritt(r), unterschied = r.gewicht && Math.round((r.gewicht.ende - r.gewicht.start) * 10) / 10;
  if (!hatInhalt(r)) return <p className="leise absatz">{r.laeuft ? 'In diesem Zeitraum gibt es noch nichts zu zeigen.' : 'Hier war nichts geplant und nichts eingetragen.'}</p>;
  return (
    <>
      <p className="fazit">{fazit(r)}</p>
      <dl className="kennzahlen">
        <div><dt>Einheiten</dt><dd>{r.trainings + r.laeufe}{r.faellig > 0 && <small>{r.erledigt} von {r.faellig} Pflicht</small>}</dd></div>
        <div><dt>Zeit</dt><dd>{stunden(r.minuten)}</dd></div>
        <div><dt>Sätze</dt><dd>{zahl(r.saetze)}</dd></div>
        <div><dt>Laufen</dt><dd>{zahl(r.km, 1)} km</dd></div>
      </dl>
      {r.rekorde.length > 0 && (
        <><h3>Neue Bestwerte</h3><ul className="kurzliste">{r.rekorde.slice(0, 5).map((x) => <li key={x.uebung.id}><span>{x.uebung.name}</span><span className="rechtsbuendig"><b>{wertText(x.wert, x.uebung)}</b><span className="leise klein">vorher {wertText(x.vorher, x.uebung)}</span></span></li>)}</ul>
          {r.rekorde.some((x) => x.uebung.messart === 'gewicht') && <p className="leise klein">Bei Gewichten zählt die geschätzte Maximalkraft.</p>}</>
      )}
      {r.besser.length + r.schwaecher.length > 0 && (
        <><h3>Verglichen mit davor</h3><ul className="kurzliste">{[...r.besser.slice(0, 3), ...r.schwaecher.slice(0, 3)].map((x) => <li key={x.uebung.id}><span>{x.uebung.name}</span><Marke urteil={x.urteil} text={prozentText(x.prozent)} /></li>)}</ul></>
      )}
      {r.trainings > 0 && !r.verglichen && <p className="leise klein absatzklein">Ob du stärker geworden bist, zeigt sich ab drei früheren Einheiten derselben Übung.</p>}
      {(r.ausfaelle.length > 0 || r.ungeklaert > 0) && <><h3>Ausgefallen</h3><p className="leise">{[...r.ausfaelle.map((a) => `${GRUENDE[a.grund]}${a.anzahl > 1 ? ` (${a.anzahl})` : ''}`), ...(r.ungeklaert ? [`ohne Grund (${r.ungeklaert})`] : [])].join(', ')}</p></>}
      {r.gewicht && unterschied !== undefined && <><h3>Körpergewicht</h3><p className="leise">{zahl(r.gewicht.ende)} kg, {unterschied === 0 ? 'unverändert' : `${zahl(Math.abs(unterschied), 1)} kg ${unterschied > 0 ? 'mehr' : 'weniger'}`}.</p></>}
      {schritt && <p className="meldung"><Symbol name="vor" /><span><b>Nächster Schritt</b><br />{schritt}</span></p>}
    </>
  );
}

export function Rueckblick({ daten, heute, start }: { daten: AnalyseDaten; heute: string; start?: Zeitraum }) {
  const stand = usePlan(), [art, setzeArt] = useState<Zeitraum>(start ?? 'woche'), [eigen, setzeEigen] = useState<number>();
  if (!stand) return null;
  const am = (n: number) => rueckblick({ ...daten, einheiten: stand.einheiten, erledigt: stand.erledigt }, grenzen(art, heute, n), heute);
  // Zuerst der letzte volle Zeitraum, solange es dort etwas zu sehen gibt.
  const zurueck = eigen ?? (hatInhalt(am(1)) ? 1 : 0), r = am(zurueck);
  const erster = [daten.workouts[0]?.datum, daten.laeufe[0]?.datum, stand.einheiten[0]?.datum].filter((d): d is string => !!d).sort()[0];
  return (
    <>
      <div className="wahl zweiteilig" role="group" aria-label="Zeitraum">{(['woche', 'monat'] as const).map((a) => <button key={a} aria-pressed={a === art} onClick={() => { setzeArt(a); setzeEigen(undefined); }}>{a === 'woche' ? 'Woche' : 'Monat'}</button>)}</div>
      <div className="blaettern">
        <button className="rund" aria-label="Früher" disabled={!erster || r.von <= erster} onClick={() => setzeEigen(zurueck + 1)}><Symbol name="zurueck" /></button>
        <p>{name(art, r.von, r.bis)}{r.laeuft && <span className="leise klein block">läuft noch</span>}</p>
        <button className="rund" aria-label="Später" disabled={zurueck === 0} onClick={() => setzeEigen(zurueck - 1)}><Symbol name="vor" /></button>
      </div>
      <Inhalt r={r} />
    </>
  );
}

/** Hinweis am Wochen- und Monatsanfang, nur wenn es etwas zu zeigen gibt. */
export function RueckblickHinweis({ daten, heute }: { daten: AnalyseDaten; heute: string }) {
  const stand = usePlan(), [offen, setzeOffen] = useState(false);
  const art: Zeitraum | undefined = Number(heute.slice(8)) <= 2 ? 'monat' : wochentag(heute) <= 1 ? 'woche' : undefined;
  if (!stand || !art) return null;
  const r = rueckblick({ ...daten, einheiten: stand.einheiten, erledigt: stand.erledigt }, grenzen(art, heute, 1), heute);
  if (!r.trainings && !r.laeufe) return null;
  return (
    <>
      <aside className="karte hinweis"><p>{art === 'woche' ? 'Letzte Woche' : 'Letzter Monat'}: {fazit(r)}</p><button onClick={() => setzeOffen(true)}>Rückblick</button></aside>
      {offen && <Blatt titel="Rückblick" schliesse={() => setzeOffen(false)}><Rueckblick daten={daten} heute={heute} start={art} /></Blatt>}
    </>
  );
}
