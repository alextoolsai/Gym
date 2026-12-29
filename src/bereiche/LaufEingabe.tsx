import { useState } from 'react';
import { Blatt } from '../bausteine/Blatt';
import { Loeschen } from '../bausteine/Loeschen';
import { Tasten } from '../bausteine/Tasten';
import { LAUFNAME } from '../daten/plan';
import { db } from '../db/db';
import { speichereLauf } from '../db/training';
import type { Lauf, LaufTyp, Planeinheit } from '../db/typen';
import { alsZiffern, liesZahl, liesZeit, tippeZahl, tippeZeit, zeigeZeit, type Taste } from '../regeln/eingabe';
import { SCHWELLEN } from '../regeln/schwellen';
import { dauer, zahl } from '../regeln/text';

export function LaufEingabe({ einheit, lauf, datum: vorschlag, heute, schliesse }: { einheit?: Planeinheit; lauf?: Lauf; datum?: string; heute: string; schliesse: () => void }) {
  const [typ, setzeTyp] = useState<LaufTyp>(lauf?.typ ?? einheit?.lauf?.typ ?? 'locker');
  const [km, setzeKm] = useState(() => { const n = lauf?.distanzKm ?? einheit?.lauf?.km; return n ? zahl(n) : ''; });
  const [zeit, setzeZeit] = useState(lauf ? alsZiffern(lauf.dauerSek) : '');
  const [datum, setzeDatum] = useState(lauf?.datum ?? vorschlag ?? heute);
  const [feld, setzeFeld] = useState<'km' | 'zeit'>(km ? 'zeit' : 'km');
  const [frisch, setzeFrisch] = useState(true);
  const [fehler, setzeFehler] = useState(false);
  const strecke = liesZahl(km), sek = liesZeit(zeit), pace = strecke && sek ? sek / strecke : 0;
  const seltsam = pace > 0 && (pace < SCHWELLEN.tempoPlausibelSek[0] || pace > SCHWELLEN.tempoPlausibelSek[1]);
  const teile = typ === 'tempo' || typ === 'intervalle';

  function tippe(t: Taste) {
    if (feld === 'km') setzeKm(tippeZahl(frisch ? '' : km, t));
    else setzeZeit(tippeZeit(frisch && t !== 'weg' ? '' : zeit, t));
    setzeFrisch(false);
  }
  const waehle = (f: 'km' | 'zeit') => { setzeFeld(f); setzeFrisch(true); };
  async function speichere() {
    try {
      const einheitId = lauf ? lauf.planeinheitId : einheit?.id;
      await speichereLauf(db, { ...(lauf ? { id: lauf.id } : {}), ...(einheitId ? { planeinheitId: einheitId } : {}), datum, typ, distanzKm: strecke, dauerSek: sek });
      schliesse();
    } catch { setzeFehler(true); }
  }
  return (
    <Blatt titel={einheit?.titel ?? (lauf ? LAUFNAME[lauf.typ] : 'Lauf eintragen')} schliesse={schliesse}>
      {!einheit && (
        <div className="wahl umbruch" role="group" aria-label="Art des Laufs">
          {(Object.keys(LAUFNAME) as LaufTyp[]).map((t) => <button key={t} aria-pressed={t === typ} onClick={() => setzeTyp(t)}>{{ locker: 'Locker', lang: 'Lang', tempo: 'Tempo', intervalle: 'Intervalle', test: 'Test' }[t]}</button>)}
        </div>
      )}
      {teile && <p className="leise">Nur die schnellen Abschnitte zählen, ohne Ein- und Auslaufen und ohne Trabpausen. So bleibt dein Tempo vergleichbar.</p>}
      <div className="felder">
        <button aria-pressed={feld === 'km'} onClick={() => waehle('km')}><span className="leise">Strecke</span><b>{km || '0'}</b><span className="leise">km</span></button>
        <button aria-pressed={feld === 'zeit'} onClick={() => waehle('zeit')}><span className="leise">Zeit</span><b>{zeigeZeit(zeit)}</b><span className="leise">{zeit.length > 4 ? 'Std., Min., Sek.' : 'Min., Sek.'}</span></button>
      </div>
      <p className="mitte tempo" aria-live="polite">{pace ? `${dauer(pace)} Min./km${seltsam ? '. Stimmt das so?' : ''}` : 'Dein Tempo rechnet die App aus.'}</p>
      <Tasten tippe={tippe} komma={feld === 'km'} />
      <label className="zeile"><span>Datum</span><input type="date" value={datum} max={heute} onChange={(e) => { if (e.target.value) setzeDatum(e.target.value); }} /></label>
      {fehler && <p className="meldung fehler">Der Lauf konnte nicht gespeichert werden. Versuche es noch einmal.</p>}
      <button className="knopf" disabled={!pace} onClick={() => void speichere()}>Lauf speichern</button>
      {lauf && <Loeschen was="Lauf" loesche={() => void db.laeufe.delete(lauf.id).then(schliesse)} />}
    </Blatt>
  );
}
