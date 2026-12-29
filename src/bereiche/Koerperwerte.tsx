import { useState } from 'react';
import { Blatt } from '../bausteine/Blatt';
import { useEinstellungen } from '../bausteine/daten';
import { Linie, Skala } from '../bausteine/Diagramme';
import { db, setzeEinstellung } from '../db/db';
import { speichereMesswert, type KoerperArt } from '../db/koerper';
import type { Messwert } from '../db/typen';
import { tagKurz } from '../regeln/datum';
import { bauchStufe, bmi, BMI_STUFEN, bmiStufe, jahrGrenzen, KOERPERGRENZEN, liesWert } from '../regeln/koerper';
import { SCHWELLEN } from '../regeln/schwellen';
import { zahl } from '../regeln/text';

const letzter = (m: Messwert[], art: KoerperArt) => m.filter((x) => x.art === art).at(-1);

function Eingabe({ messwerte, heute, schliesse }: { messwerte: Messwert[]; heute: string; schliesse: () => void }) {
  const e = useEinstellungen();
  const alt = { gewicht: letzter(messwerte, 'gewicht')?.wert, bauch: letzter(messwerte, 'bauch')?.wert, groesse: e?.groesseCm, jahr: e?.geburtsjahr };
  const [neu, setzeNeu] = useState<Partial<Record<keyof typeof alt, string>>>({});
  const [datum, setzeDatum] = useState(heute);
  const [fehler, setzeFehler] = useState(false);
  const [weg, setzeWeg] = useState<string>();
  if (!e) return null;
  const felder: [keyof typeof alt, string, string, readonly [number, number]][] = [
    ['gewicht', 'Gewicht', 'kg', KOERPERGRENZEN.gewicht], ['bauch', 'Bauchumfang', 'cm', KOERPERGRENZEN.bauch],
    ['groesse', 'Größe', 'cm', KOERPERGRENZEN.groesse], ['jahr', 'Geburtsjahr', '', jahrGrenzen(heute)],
  ];
  const falsch = felder.filter(([k, , , g]) => neu[k]?.trim() && (liesWert(neu[k]!, g) === undefined || (k === 'jahr' && !/^\d{4}$/.test(neu[k]!.trim()))));
  const etwas = felder.some(([k]) => neu[k]?.trim());
  async function speichere() {
    const wert = (k: keyof typeof alt) => { const t = neu[k]; return t ? liesWert(t, felder.find((f) => f[0] === k)![3]) : undefined; };
    try {
      await db.transaction('rw', db.messwerte, db.einstellungen, async () => {
        for (const art of ['gewicht', 'bauch'] as const) { const n = wert(art); if (n !== undefined) await speichereMesswert(db, art, n, datum); }
        const g = wert('groesse'), j = wert('jahr');
        if (g !== undefined) await setzeEinstellung(db, 'groesseCm', g);
        if (j !== undefined) await setzeEinstellung(db, 'geburtsjahr', j);
      });
      schliesse();
    } catch { setzeFehler(true); }
  }
  const eintraege = messwerte.slice(-6).reverse();
  return (
    <Blatt titel="Körperwerte" schliesse={schliesse}>
      <p className="leise">Bleibt nur auf diesem Gerät. Fülle aus, was du eintragen willst.</p>
      <div className="angaben">
        {felder.map(([k, name, einheit]) => (
          <label className="zeile" key={k}><span>{name}</span><span className="angabe">
            <input inputMode={k === 'jahr' ? 'numeric' : 'decimal'} autoComplete="off" maxLength={6} placeholder={alt[k] === undefined ? 'fehlt' : k === 'jahr' ? `${alt[k]}` : zahl(alt[k]!)} value={neu[k] ?? ''} onChange={(x) => setzeNeu({ ...neu, [k]: x.target.value })} />{einheit && <span className="leise">{einheit}</span>}
          </span></label>
        ))}
        <label className="zeile"><span>Gemessen am</span><input type="date" value={datum} max={heute} onChange={(x) => { if (x.target.value) setzeDatum(x.target.value); }} /></label>
        <div className="zeile"><span>Vergleich mit</span><div className="wahl" role="group" aria-label="Vergleich mit">
          {([['m', 'Männern'], ['w', 'Frauen']] as const).map(([g, n]) => <button key={g} aria-pressed={e.geschlecht === g} onClick={() => void setzeEinstellung(db, 'geschlecht', g)}>{n}</button>)}
        </div></div>
      </div>
      {falsch.length > 0 && <p className="folge leise" role="status">{falsch.map(([k, name, einheit, [a, b]]) => (k === 'jahr' ? `${name}: ${a} bis ${b}.` : `${name}: ${a} bis ${b} ${einheit}.`)).join(' ')}</p>}
      {fehler && <p className="meldung fehler" role="alert">Das wurde nicht gespeichert. Tippe noch einmal.</p>}
      <button className="knopf" disabled={!etwas || falsch.length > 0} onClick={() => void speichere()}>Speichern</button>
      {eintraege.length > 0 && (
        <>
          <h3>Letzte Einträge</h3>
          <ul className="saetze">{eintraege.map((m) => (
            <li key={m.id}><span>{tagKurz(m.datum)}: {zahl(m.wert ?? 0)} {m.art === 'gewicht' ? 'kg' : 'cm Bauch'}</span>
              {weg === m.id ? <button onClick={() => void db.messwerte.delete(m.id)}>Wirklich löschen</button> : <button onClick={() => setzeWeg(m.id)}>Löschen</button>}</li>
          ))}</ul>
        </>
      )}
    </Blatt>
  );
}

export function Koerperwerte({ messwerte, heute }: { messwerte: Messwert[]; heute: string }) {
  const e = useEinstellungen();
  const [offen, setzeOffen] = useState(false);
  const [gewaehlt, waehle] = useState<string>();
  if (!e) return null;
  const gewicht = letzter(messwerte, 'gewicht'), bauch = letzter(messwerte, 'bauch'), alle = messwerte.filter((m) => m.art === 'gewicht' && m.wert);
  const wert = gewicht?.wert && e.groesseCm ? bmi(gewicht.wert, e.groesseCm) : undefined, stufe = wert === undefined ? 0 : bmiStufe(wert);
  const b = bauch?.wert && e.geschlecht ? bauchStufe(bauch.wert, e.geschlecht) : undefined, grenze = e.geschlecht && SCHWELLEN.bauchCm[e.geschlecht];
  const punkt = alle.find((m) => m.id === gewaehlt) ?? alle.at(-1);
  return (
    <section className="karte">
      <h2>Körperwerte</h2>
      {wert === undefined ? <p className="leise">Mit Größe und Gewicht ordnet die App deinen BMI nach der WHO ein, mit dem Bauchumfang auch dein Gesundheitsrisiko.</p> : (
        <>
          <p className="quote">{zahl(Math.round(wert * 10) / 10, 1)}<small>BMI</small></p>
          <p>{BMI_STUFEN[stufe]} nach WHO</p>
          <Skala grenzen={SCHWELLEN.bmi} von={15} bis={43} wert={wert} stufe={stufe} />
          <p className="leise klein">Der BMI unterscheidet nicht zwischen Muskeln und Fett. Wer viel Kraft trainiert, liegt oft höher. Dann sagt der Bauchumfang mehr aus.</p>
        </>
      )}
      {bauch?.wert !== undefined && (
        <>
          <h3>Bauchumfang {zahl(bauch.wert)} cm</h3>
          <p className="leise">{b === undefined ? 'Für die Einordnung fehlt die Angabe „Vergleich mit“.'
            : b === 0 ? `Unauffällig. Nach WHO steigt das Risiko für Herz und Stoffwechsel über ${grenze![0]} cm.`
            : `${b === 1 ? 'Erhöhtes' : 'Deutlich erhöhtes'} Risiko für Herz und Stoffwechsel nach WHO, die Grenze liegt bei ${grenze![b - 1]} cm.`}</p>
        </>
      )}
      {alle.length > 1 && punkt && (
        <>
          <h3>Gewicht {zahl(punkt.wert!)} kg<span className="leise nebenbei">{tagKurz(punkt.datum)}</span></h3>
          <Linie name="Gewicht" punkte={alle.map((m) => ({ id: m.id, datum: m.datum, wert: m.wert! }))} einheit={(n) => `${zahl(n)} kg`} gewaehlt={punkt.id} waehle={waehle} />
        </>
      )}
      <button className={`knopf${wert === undefined ? '' : ' zweit'}`} onClick={() => setzeOffen(true)}>Körperwerte eintragen</button>
      {offen && <Eingabe messwerte={messwerte} heute={heute} schliesse={() => setzeOffen(false)} />}
    </section>
  );
}
