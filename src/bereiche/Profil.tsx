import { useState } from 'react';
import { Blatt } from '../bausteine/Blatt';
import { useProfil } from '../bausteine/daten';
import { BESCHWERDEN } from '../daten/muster';
import { db, setzeEinstellung } from '../db/db';
import { speichereMesswert } from '../db/koerper';
import type { Beschwerde, EinstellungsWerte } from '../db/typen';
import { BMI_STUFEN, bmiStufe, jahrGrenzen, KOERPERGRENZEN, liesWert } from '../regeln/koerper';
import { ERFAHRUNGEN } from '../regeln/planer';
import { bmiVon, type Profil } from '../regeln/profil';
import { dauer, zahl } from '../regeln/text';

type Stand = Profil & { angaben: Partial<EinstellungsWerte> };

/** Zahlenfeld, das sofort speichert, sobald die Eingabe stimmt. */
function Zahlenfeld({ name, einheit, wert, grenzen, jahr, speichere }: { name: string; einheit?: string; wert: number | undefined; grenzen: readonly [number, number]; jahr?: boolean; speichere: (n: number) => void }) {
  const [text, setzeText] = useState<string>(), [fertig, setzeFertig] = useState(false);
  const lies = (t: string) => (jahr && !/^\d{4}$/.test(t.trim()) ? undefined : liesWert(t, grenzen));
  const falsch = fertig && !!text?.trim() && lies(text) === undefined;
  return (
    <>
      <label className="zeile"><span>{name}</span><span className="angabe">
        <input inputMode={jahr ? 'numeric' : 'decimal'} autoComplete="off" maxLength={6} placeholder="–" aria-invalid={falsch} value={text ?? (wert === undefined ? '' : jahr ? `${wert}` : zahl(wert))}
          onFocus={() => setzeFertig(false)} onBlur={() => setzeFertig(true)} onChange={(e) => { setzeText(e.target.value); const n = lies(e.target.value); if (n !== undefined) speichere(n); }} />
        <span className="leise">{einheit}</span></span></label>
      {falsch && <p className="leise klein falsch" role="alert">{grenzen[0]} bis {grenzen[1]}{einheit ? ` ${einheit}` : ''}</p>}
    </>
  );
}

/** Alle Angaben zur Person. Speichert jede Eingabe sofort, nichts davon ist Pflicht. */
export function ProfilFelder({ p, heute }: { p: Stand; heute: string }) {
  const e = p.angaben, setze = <K extends keyof EinstellungsWerte>(k: K, w: EinstellungsWerte[K]) => void setzeEinstellung(db, k, w);
  const jahr = jahrGrenzen(heute), b = bmiVon(p);
  return (
    <>
      <h3>Geschlecht</h3>
      <div className="auswahlknoepfe zwei" role="group" aria-label="Geschlecht">
        {([['w', 'Weiblich'], ['m', 'Männlich']] as const).map(([g, n]) => <button key={g} aria-pressed={e.geschlecht === g} onClick={() => (e.geschlecht === g ? void db.einstellungen.delete('geschlecht') : setze('geschlecht', g))}>{n}</button>)}
      </div>
      <div className="angaben absatz">
        <Zahlenfeld name="Geburtsjahr" jahr wert={e.geburtsjahr} grenzen={jahr} speichere={(n) => setze('geburtsjahr', n)} />
        <Zahlenfeld name="Größe" einheit="cm" wert={e.groesseCm} grenzen={KOERPERGRENZEN.groesse} speichere={(n) => setze('groesseCm', n)} />
        <Zahlenfeld name="Gewicht" einheit="kg" wert={p.gewichtKg} grenzen={KOERPERGRENZEN.gewicht} speichere={(n) => void speichereMesswert(db, 'gewicht', n, heute)} />
      </div>
      {b !== undefined && <p className="leise klein">BMI {zahl(b, 1)}, {BMI_STUFEN[bmiStufe(b)]} nach WHO.</p>}
      <h3>Trainingserfahrung mit Gewichten</h3>
      <div className="ziele knapp" role="group" aria-label="Trainingserfahrung">
        {(Object.keys(ERFAHRUNGEN) as (keyof typeof ERFAHRUNGEN)[]).map((k) => <button key={k} aria-pressed={e.erfahrung === k} onClick={() => setze('erfahrung', k)}><b>{ERFAHRUNGEN[k][0]}</b><span className="leise klein">{ERFAHRUNGEN[k][1]}</span></button>)}
      </div>
      <h3>Beschwerden</h3>
      <div className="auswahlknoepfe links" role="group" aria-label="Beschwerden">
        {(Object.keys(BESCHWERDEN) as Beschwerde[]).map((k) => { const an = p.beschwerden.includes(k); return <button key={k} aria-pressed={an} onClick={() => setze('beschwerden', an ? p.beschwerden.filter((x) => x !== k) : [...p.beschwerden, k])}>{BESCHWERDEN[k].name}</button>; })}
      </div>
      {p.beschwerden.map((k) => <p key={k} className="leise klein absatzklein">{BESCHWERDEN[k].hinweis}</p>)}
    </>
  );
}

const fehlt = (p: Stand) => [!p.angaben.geschlecht && 'Geschlecht', !p.alter && 'Geburtsjahr', !p.groesseCm && 'Größe', !p.gewichtKg && 'Gewicht', !p.angaben.erfahrung && 'Erfahrung'].filter((x): x is string => !!x);
export const fehltText = (p: Stand) => { const f = fehlt(p); return f.length ? `Es ${f.length === 1 ? 'fehlt' : 'fehlen'} noch: ${f.join(', ')}.` : undefined; };

export function ProfilKarte({ heute }: { heute: string }) {
  const p = useProfil(heute);
  const [offen, setzeOffen] = useState(false);
  if (!p) return null;
  const lauf = p.angaben.ausgangslauf, teile = [p.angaben.geschlecht && { m: 'Männlich', w: 'Weiblich' }[p.angaben.geschlecht], p.alter && `${p.alter} Jahre`, p.groesseCm && `${zahl(p.groesseCm)} cm`, p.gewichtKg && `${zahl(p.gewichtKg)} kg`].filter(Boolean);
  return (
    <section className="karte">
      <h2>Dein Profil</h2>
      <p>{teile.join(', ') || 'Noch leer'}</p>
      <p className="leise">{fehltText(p) ?? `Erfahrung: ${ERFAHRUNGEN[p.erfahrung][0]}${p.beschwerden.length ? `. Rücksicht auf: ${p.beschwerden.map((b) => BESCHWERDEN[b].name).join(', ')}` : ''}.`}</p>
      <button className={`knopf${fehltText(p) ? '' : ' zweit'}`} onClick={() => setzeOffen(true)}>{teile.length ? 'Profil bearbeiten' : 'Profil ausfüllen'}</button>
      {offen && (
        <Blatt titel="Dein Profil" schliesse={() => setzeOffen(false)}>
          <p className="leise">Bestimmt Übungen, Umfang und Startgewichte neuer Pläne und die Vergleichswerte in der Analyse. Bleibt nur auf diesem Gerät.</p>
          <ProfilFelder p={p} heute={heute} />
          {lauf && (
            <>
              <h3>Früheres Laufergebnis</h3>
              <div className="zeile"><span>{zahl(lauf.km)} km in {dauer(lauf.sek)}</span><button className="textknopf schmal" onClick={() => void db.einstellungen.delete('ausgangslauf')}>Entfernen</button></div>
              <p className="leise klein">Daraus rechnet die App dein lockeres Tempo, bis es einen Testlauf gibt.</p>
            </>
          )}
          <button className="knopf" onClick={() => setzeOffen(false)}>Fertig</button>
        </Blatt>
      )}
    </section>
  );
}
