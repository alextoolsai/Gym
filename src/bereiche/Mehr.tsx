import { useEffect, useRef, useState } from 'react';
import { db, setzeEinstellung } from '../db/db';
import {
  dateiname, erstelleSicherung, leseSicherung, SicherungsFehler, spieleEin, umfangDatei, umfangDatenbank, type Sicherung, type Umfang,
} from '../db/sicherung';
import { legeUebungenAn } from '../db/training';
import { richteProfilEin } from '../db/uebergang';

import { ProfilKarte } from './Profil';
import { useEinstellungen, useHeute } from '../bausteine/daten';
import { Symbol } from '../bausteine/Symbol';

const kg = (n: number) => `${n.toLocaleString('de-DE')} kg`;
const zeitpunkt = (iso: string) => new Date(iso).toLocaleString('de-DE', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const STANGEN = [5, 7.5, 10, 12.5, 15, 17.5, 20, 25];
const SCHRITTE = [1, 2, 2.5];

function Stufen({ name, werte, wert, setze }: { name: string; werte: number[]; wert: number; setze: (n: number) => void }) {
  const i = werte.indexOf(wert);
  return (
    <div className="stufen" role="group" aria-label={name}>
      <button aria-label={`${name}: weniger`} disabled={i <= 0} onClick={() => setze(werte[i - 1]!)}><Symbol name="minus" /></button>
      <output>{kg(wert)}</output>
      <button aria-label={`${name}: mehr`} disabled={i >= werte.length - 1} onClick={() => setze(werte[i + 1]!)}><Symbol name="plus" /></button>
    </div>
  );
}

type Meldung = { art: 'gut' | 'fehler'; text: string };

export function Mehr({ offlineBereit }: { offlineBereit: boolean }) {
  const heute = useHeute();
  const werte = useEinstellungen();
  const [meldung, setzeMeldung] = useState<Meldung>();
  const [arbeitet, setzeArbeitet] = useState(false);
  const [auswahl, setzeAuswahl] = useState<{ neu: Sicherung; jetzt: Umfang }>();
  const bereit = useRef<{ datei: File; erstelltAm: string }>(undefined);
  const feld = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!auswahl) return;
    dialog.current?.showModal();
    // Sonst markiert das iPhone den ersten Knopf, also ausgerechnet „Daten ersetzen“.
    dialog.current?.focus();
  }, [auswahl]);
  if (!werte) return null;

  async function sichere() {
    setzeArbeitet(true);
    setzeMeldung(undefined);
    try {
      let s = bereit.current;
      if (!s) {
        const jetzt = new Date();
        const inhalt = await erstelleSicherung(db, jetzt);
        s = { datei: new File([JSON.stringify(inhalt)], dateiname(jetzt), { type: 'application/json' }), erstelltAm: inhalt.erstelltAm };
      }
      if (navigator.canShare?.({ files: [s.datei] })) {
        try {
          await navigator.share({ files: [s.datei] });
        } catch (e) {
          const name = e instanceof DOMException ? e.name : '';
          if (name === 'AbortError') { bereit.current = undefined; return; }
          // Das iPhone verlangt nach längerem Vorbereiten einen frischen Tipp.
          if (name === 'NotAllowedError' && !bereit.current) {
            bereit.current = s;
            setzeMeldung({ art: 'gut', text: 'Die Sicherung ist vorbereitet. Tippe noch einmal auf „Sicherung speichern“.' });
            return;
          }
          throw e;
        }
      } else {
        const url = URL.createObjectURL(s.datei);
        const a = Object.assign(document.createElement('a'), { href: url, download: s.datei.name });
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      }
      bereit.current = undefined;
      await setzeEinstellung(db, 'letzteSicherung', s.erstelltAm);
      setzeMeldung({ art: 'gut', text: 'Sicherung erstellt. Bewahre sie am besten in iCloud Drive auf.' });
    } catch {
      bereit.current = undefined;
      setzeMeldung({ art: 'fehler', text: 'Die Sicherung konnte nicht erstellt werden. Versuche es noch einmal.' });
    } finally {
      setzeArbeitet(false);
    }
  }

  async function pruefeDatei(datei: File) {
    setzeMeldung(undefined);
    try {
      const neu = leseSicherung(await datei.text());
      setzeAuswahl({ neu, jetzt: await umfangDatenbank(db) });
    } catch (e) {
      setzeMeldung({ art: 'fehler', text: e instanceof SicherungsFehler ? e.message : 'Diese Datei lässt sich nicht öffnen.' });
    }
  }

  async function einspielen() {
    if (!auswahl) return;
    setzeArbeitet(true);
    try {
      await spieleEin(db, auswahl.neu);
      await legeUebungenAn(db);
      await richteProfilEin(db);
      setzeMeldung({ art: 'gut', text: `Wiederhergestellt: Stand vom ${zeitpunkt(auswahl.neu.erstelltAm)}.` });
    } catch (e) {
      setzeMeldung({ art: 'fehler', text: e instanceof SicherungsFehler ? e.message : 'Das Wiederherstellen hat nicht geklappt. Deine bisherigen Daten sind unverändert.' });
    } finally {
      dialog.current?.close();
      setzeArbeitet(false);
    }
  }

  const neu = auswahl && umfangDatei(auswahl.neu);
  return (
    <>
      <h1 className="titel">Mehr</h1>
      <ProfilKarte heute={heute} />
      <section className="karte">
        <h2>Datensicherung</h2>
        <p className="leise">{werte.letzteSicherung ? `Letzte Sicherung: ${zeitpunkt(werte.letzteSicherung)}.` : 'Noch keine Sicherung.'} Löschst du die App vom Homebildschirm, sind auch die Daten weg.</p>
        <button className="knopf" disabled={arbeitet} onClick={sichere}>Sicherung speichern</button>
        <button className="knopf zweit" disabled={arbeitet} onClick={() => feld.current?.click()}>Sicherung wiederherstellen</button>
        <input ref={feld} className="versteckt" type="file" accept="application/json,.json" tabIndex={-1} aria-label="Sicherungsdatei wählen"
          onChange={(e) => { const d = e.target.files?.[0]; e.target.value = ''; if (d) void pruefeDatei(d); }} />
        <div role="status">{meldung && <p className={`meldung ${meldung.art}`}><Symbol name={meldung.art === 'gut' ? 'haken' : 'achtung'} /><span>{meldung.text}</span></p>}</div>
      </section>

      <section className="karte">
        <h2>Dein Studio</h2>
        <div className="zeile"><span>Hantelstange</span><Stufen name="Hantelstange" werte={STANGEN} wert={werte.stangeKg} setze={(n) => void setzeEinstellung(db, 'stangeKg', n)} /></div>
        <div className="zeile"><span>Kurzhantel-Schritte</span><Stufen name="Kurzhantel-Schritte" werte={SCHRITTE} wert={werte.kurzhantelSchrittKg} setze={(n) => void setzeEinstellung(db, 'kurzhantelSchrittKg', n)} /></div>
        <div className="zeile"><span id="s25">25-kg-Scheiben vorhanden</span>
          <button className="schalter" role="switch" aria-labelledby="s25" aria-checked={werte.scheibe25} onClick={() => void setzeEinstellung(db, 'scheibe25', !werte.scheibe25)}><i /></button></div>
      </section>

      <section className="karte">
        <h2>App</h2>
        <dl>
          <div className="zeile"><dt>Ohne Internet</dt><dd>{offlineBereit ? 'bereit' : 'noch nicht bereit'}</dd></div>
          <div className="zeile"><dt>Speicherort</dt><dd>nur auf diesem Gerät</dd></div>
          <div className="zeile"><dt>Version</dt><dd>{__APP_VERSION__}</dd></div>
        </dl>
      </section>

      <dialog ref={dialog} tabIndex={-1} aria-labelledby="ersetzen" onClose={() => setzeAuswahl(undefined)}>
        {auswahl && neu && (
          <>
            <h2 id="ersetzen">Alle Daten ersetzen?</h2>
            <p className="leise">Der Stand vom {zeitpunkt(auswahl.neu.erstelltAm)} ersetzt alles, was jetzt in der App ist. Das lässt sich nicht rückgängig machen.</p>
            <table>
              <thead><tr><th><span className="versteckt">Daten</span></th><th>Jetzt</th><th>Sicherung</th></tr></thead>
              <tbody>
                {([['Workouts', 'workouts'], ['Läufe', 'laeufe'], ['Messwerte und Fotos', 'messwerte']] as const).map(([n, k]) => (
                  <tr key={k}><th>{n}</th><td>{auswahl.jetzt[k]}</td><td>{neu[k]}</td></tr>
                ))}
              </tbody>
            </table>
            <button className="knopf" disabled={arbeitet} onClick={einspielen}>Daten ersetzen</button>
            <button className="knopf zweit" disabled={arbeitet} onClick={() => dialog.current?.close()}>Abbrechen</button>
          </>
        )}
      </dialog>
    </>
  );
}
