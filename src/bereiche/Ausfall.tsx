import { useState } from 'react';
import { Blatt } from '../bausteine/Blatt';
import { usePlan } from '../bausteine/daten';
import { Symbol } from '../bausteine/Symbol';
import { db } from '../db/db';
import { trageAusfallEin, verschiebe } from '../db/training';
import type { AusfallGrund, Planeinheit } from '../db/typen';
import { montagVon, plusTage, tageZwischen, tagKurz, tagName } from '../regeln/datum';
import { folgeText, GRUENDE, ungeklaerte } from '../regeln/treue';
import type { Aktionen } from './typen';

/** Grund wählen und eintragen. Ohne Grund bleibt der Knopf gesperrt. */
function Grundwahl({ betroffen, heute, fertig, vorher }: { betroffen: Planeinheit[]; heute: string; fertig: () => void; vorher?: Planeinheit['ausfall'] }) {
  const stand = usePlan();
  const [grund, setzeGrund] = useState<AusfallGrund | undefined>(vorher?.grund);
  const [notiz, setzeNotiz] = useState(vorher?.notiz ?? '');
  const [fehler, setzeFehler] = useState(false);
  const fehltText = grund === 'sonstiges' && !notiz.trim();
  async function speichere() {
    try { await trageAusfallEin(db, betroffen.map((e) => e.id), grund!, notiz, new Date()); fertig(); } catch { setzeFehler(true); }
  }
  return (
    <>
      <h3>Warum?</h3>
      <div className="gruende" role="group" aria-label="Grund">
        {(Object.keys(GRUENDE) as AusfallGrund[]).map((g) => <button key={g} aria-pressed={g === grund} onClick={() => setzeGrund(g)}>{GRUENDE[g]}</button>)}
      </div>
      {grund === 'sonstiges' && <input className="textfeld" type="text" maxLength={80} placeholder="Was war der Grund?" aria-label="Grund in eigenen Worten" value={notiz} onChange={(e) => setzeNotiz(e.target.value)} />}
      <p className="leise folge" aria-live="polite">{grund && stand && betroffen.length > 0 ? folgeText({ ...stand, heute }, betroffen, grund) : ''}</p>
      {fehler && <p className="meldung fehler" role="alert">Der Ausfall wurde nicht gespeichert. Tippe noch einmal.</p>}
      <button className="knopf" disabled={!grund || fehltText || !betroffen.length} onClick={() => void speichere()}>{betroffen.length > 1 ? `${betroffen.length} Ausfälle eintragen` : 'Ausfall eintragen'}</button>
    </>
  );
}

/** Eine einzelne Einheit oder alle offenen in einem Zeitraum fallen aus. */
export function AusfallBlatt({ einheit, heute, schliesse }: { einheit?: Planeinheit; heute: string; schliesse: () => void }) {
  const stand = usePlan();
  const [von, setzeVon] = useState(heute);
  const [bis, setzeBis] = useState(() => plusTage(heute, 6));
  if (!stand) return null;
  if (einheit) return (
    <Blatt titel={`${einheit.titel} fällt aus`} schliesse={schliesse}>
      <p className="leise">{tagName(einheit.datum)}, {tagKurz(einheit.datum)}</p>
      <Grundwahl betroffen={[einheit]} heute={heute} fertig={schliesse} {...(einheit.ausfall ? { vorher: einheit.ausfall } : {})} />
    </Blatt>
  );
  const betroffen = stand.einheiten.filter((e) => e.datum >= von && e.datum <= bis && !e.ausfall && !stand.erledigt.has(e.id));
  const tage = tageZwischen(von, bis) + 1;
  return (
    <Blatt titel="Mehrere Tage fallen aus" schliesse={schliesse}>
      <label className="zeile"><span>Von</span><input type="date" value={von} onChange={(e) => { const d = e.target.value; if (d) { setzeVon(d); if (d > bis) setzeBis(d); } }} /></label>
      <label className="zeile"><span>Bis</span><input type="date" value={bis} min={von} onChange={(e) => { if (e.target.value >= von) setzeBis(e.target.value); }} /></label>
      <p className="leise">{betroffen.length ? `${tage === 1 ? 'An dem Tag' : `In ${tage} Tagen`} ${betroffen.length === 1 ? 'fällt 1 Einheit' : `fallen ${betroffen.length} Einheiten`} aus: ${betroffen.map((e) => e.titel).join(', ')}.` : 'In dem Zeitraum liegt nichts Offenes.'}</p>
      <Grundwahl betroffen={betroffen} heute={heute} fertig={schliesse} />
    </Blatt>
  );
}

/** Fragt nach jeder verpassten Pflichteinheit. Lässt sich nicht wegtippen, nur beantworten. */
export function Pflichtabfrage({ heute, trageLaufEin }: Aktionen & { heute: string }) {
  const stand = usePlan();
  const [abgewaehlt, setzeAbgewaehlt] = useState<ReadonlySet<string>>(new Set());
  if (!stand || stand.laeuft) return null;
  const alle = ungeklaerte({ ...stand, heute });
  if (!alle.length) return null;
  const gewaehlt = alle.length === 1 ? alle : alle.filter((e) => !abgewaehlt.has(e.id));
  const eine = gewaehlt.length === 1 ? gewaehlt[0]! : undefined;
  const rest = Array.from({ length: 7 }, (_, i) => plusTage(montagVon(heute), i)).filter((t) => t >= heute);
  const schalte = (id: string) => setzeAbgewaehlt((alt) => { const neu = new Set(alt); if (!neu.delete(id)) neu.add(id); return neu; });
  return (
    <Blatt titel={alle.length === 1 ? `${alle[0]!.titel} fehlt noch` : `${alle.length} Einheiten fehlen noch`}>
      {alle.length === 1 ? <p className="leise">Stand am {tagName(alle[0]!.datum)}, {tagKurz(alle[0]!.datum)}, im Plan.</p> : (
        <ul className="auswahl">
          {alle.map((e) => (
            <li key={e.id}><button role="checkbox" aria-checked={!abgewaehlt.has(e.id)} onClick={() => schalte(e.id)}>
              <span className="kasten">{!abgewaehlt.has(e.id) && <Symbol name="haken" />}</span><span><b>{e.titel}</b><span className="leise">{tagName(e.datum)}, {tagKurz(e.datum)}</span></span>
            </button></li>
          ))}
        </ul>
      )}
      {eine && (
        <>
          <h3>Nachholen</h3>
          <div className="nachholen">
            {rest.map((t) => <button key={t} onClick={() => void verschiebe(db, eine.id, t, heute)}>{t === heute ? 'Heute' : tagName(t)}</button>)}
          </div>
          {eine.lauf && <button className="textknopf" onClick={() => trageLaufEin({ einheit: eine, datum: eine.datum })}>Ich bin gelaufen, jetzt eintragen</button>}
        </>
      )}
      <Grundwahl key={gewaehlt.map((e) => e.id).join()} betroffen={gewaehlt} heute={heute} fertig={() => setzeAbgewaehlt(new Set())} />
    </Blatt>
  );
}
