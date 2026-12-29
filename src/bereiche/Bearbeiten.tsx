import { useState } from 'react';
import { Blatt } from '../bausteine/Blatt';
import { usePlan, useUebungen } from '../bausteine/daten';
import { Symbol } from '../bausteine/Symbol';
import { db } from '../db/db';
import { aendereEinheit, legeEinheitAn, streicheAbJetzt } from '../db/planung';
import type { Planeinheit, Uebung, UebungsVorgabe } from '../db/typen';
import { montagVon, plusTage, TAGE, tagKurz, wochentag } from '../regeln/datum';
import { aendereVorgabe, beinHinweis, GRENZEN, standardVorgabe, vorlageVon, type Feld } from '../regeln/planung';
import { planAm } from '../regeln/prognose';
import { zahl, zeitText } from '../regeln/text';
import { geschaetzteMinuten, vorgabeText } from '../regeln/training';
import { Uebungswahl } from './Uebungswahl';

function Schritte({ name, text, aendere }: { name: string; text: string; aendere: (r: 1 | -1) => void }) {
  return (
    <div className="zeile"><span>{name}</span><div className="stufen">
      <button aria-label={`${name}: weniger`} onClick={() => aendere(-1)}><Symbol name="minus" /></button><output>{text}</output>
      <button aria-label={`${name}: mehr`} onClick={() => aendere(1)}><Symbol name="plus" /></button>
    </div></div>
  );
}

function Zeile({ v, u, offen, erste, letzte, klappe, setze, schiebe, tausche, entferne }: {
  v: UebungsVorgabe; u: Uebung | undefined; offen: boolean; erste: boolean; letzte: boolean;
  klappe: () => void; setze: (v: UebungsVorgabe) => void; schiebe: (r: 1 | -1) => void; tausche: () => void; entferne: () => void;
}) {
  const art = u?.messart ?? 'gewicht', text = (n: number) => (art === 'sekunden' ? zeitText(n) : `${n} Wdh.`);
  const stelle = (f: Feld) => (r: 1 | -1) => setze(aendereVorgabe(v, f, r, art));
  return (
    <li className={offen ? 'offen' : undefined}>
      <button className="eintrag" aria-expanded={offen} onClick={klappe}><span><b>{u?.name}</b><span className="leise">{vorgabeText(v, u)}</span></span><Symbol name="runter" /></button>
      {offen && (
        <div className="feinheiten">
          <Schritte name="Sätze" text={`${v.saetze}`} aendere={stelle('saetze')} />
          <Schritte name="Mindestens" text={text(v.von)} aendere={stelle('von')} />
          <Schritte name="Höchstens" text={text(v.bis)} aendere={stelle('bis')} />
          <div className="werkzeuge">
            <button aria-label="Nach oben" disabled={erste} onClick={() => schiebe(-1)}><Symbol name="hoch" /></button>
            <button aria-label="Nach unten" disabled={letzte} onClick={() => schiebe(1)}><Symbol name="runter" /></button>
            <button onClick={tausche}>Tauschen</button>
            <button onClick={entferne}>Entfernen</button>
          </div>
        </div>
      )}
    </li>
  );
}

/** Einheit anpassen oder, ohne `einheit`, eine eigene anlegen. */
export function Bearbeiten({ einheit: e, montag: woche, heute, schliesse }: { einheit?: Planeinheit; montag?: string; heute: string; schliesse: () => void }) {
  const stand = usePlan(), uebungen = useUebungen();
  const montag = e ? montagVon(e.datum) : (woche ?? montagVon(heute));
  const ersterTag = e ? wochentag(e.datum) : heute > montag ? wochentag(heute) : 0;
  const [titel, setzeTitel] = useState(e?.titel ?? '');
  const [liste, setzeListe] = useState<UebungsVorgabe[]>(e?.uebungen ?? []);
  const [tag, setzeTag] = useState(ersterTag);
  const [optional, setzeOptional] = useState(e?.optional ?? false);
  const [km, setzeKm] = useState(e?.lauf?.km ?? 0);
  const [offen, setzeOffen] = useState<string>();
  const [auswahl, setzeAuswahl] = useState<{ statt?: string }>();
  const [frage, setzeFrage] = useState<'verwerfen' | 'streichen'>();
  const [fehler, setzeFehler] = useState(false);
  if (!stand?.plan || !uebungen) return null;
  const datum = plusTage(montag, tag), plan = planAm(stand.plaene, datum)!;

  const geaendert = titel !== (e?.titel ?? '') || tag !== ersterTag || optional !== (e?.optional ?? false) || km !== (e?.lauf?.km ?? 0)
    || JSON.stringify(liste) !== JSON.stringify(e?.uebungen ?? []);
  const gueltig = !!titel.trim() && (!!e?.lauf || liste.length > 0);
  const zu = () => (geaendert ? setzeFrage('verwerfen') : schliesse());

  async function speichere(immer: boolean) {
    try {
      if (!e) await legeEinheitAn(db, plan, { titel, uebungen: liste, datum, optional }, immer);
      else await aendereEinheit(db, e.id, {
        ...(titel !== e.titel ? { titel } : {}), ...(tag !== ersterTag ? { tag } : {}), ...(optional !== e.optional ? { optional } : {}),
        ...(e.lauf ? (km !== e.lauf.km ? { km } : {}) : JSON.stringify(liste) !== JSON.stringify(e.uebungen) ? { uebungen: liste } : {}),
      }, immer, heute);
      schliesse();
    } catch { setzeFehler(true); }
  }

  if (auswahl) {
    const statt = auswahl.statt ? uebungen.get(auswahl.statt) : undefined;
    return (
      <Blatt key="wahl" titel={statt ? `Statt ${statt.name}` : 'Übung hinzufügen'} schliesse={() => setzeAuswahl(undefined)}>
        <Uebungswahl statt={statt} ohne={liste.map((v) => v.uebungId)} waehle={(u) => {
          const neu = standardVorgabe(u);
          setzeListe(statt ? liste.map((v) => (v.uebungId === statt.id ? { ...neu, saetze: v.saetze } : v)) : [...liste, neu]);
          setzeOffen(undefined);
          setzeAuswahl(undefined);
        }} />
      </Blatt>
    );
  }
  if (frage) return (
    <Blatt key={frage} titel={frage === 'verwerfen' ? 'Änderungen verwerfen?' : `${e?.titel} aus dem Plan nehmen?`} schliesse={() => setzeFrage(undefined)}>
      <p className="leise">{frage === 'verwerfen' ? 'Du hast noch nicht gespeichert.' : `${stand.einheiten.some((x) => x.datum > e!.datum && vorlageVon(x) === vorlageVon(e!)) ? `Ab ${tagKurz(e!.datum)} steht sie in keiner Woche mehr.` : 'Sie steht nur einmal im Plan und verschwindet ganz.'} Was du schon trainiert hast, bleibt gespeichert. Fällt sie nur einmal aus, nimm „Fällt aus“.`}</p>
      <button className="knopf" onClick={() => setzeFrage(undefined)}>{frage === 'verwerfen' ? 'Weiter bearbeiten' : 'Behalten'}</button>
      <button className="knopf warnung" onClick={() => { if (frage === 'streichen') void streicheAbJetzt(db, e!.id).then(schliesse, () => { setzeFrage(undefined); setzeFehler(true); }); else schliesse(); }}>{frage === 'verwerfen' ? 'Verwerfen' : 'Aus dem Plan nehmen'}</button>
    </Blatt>
  );

  const warnung = beinHinweis({ typ: e?.typ ?? 'kraft', titel, uebungen: liste, leichter: e?.leichter ?? false, datum, ...(e?.vorlage ? { vorlage: e.vorlage } : {}) }, stand.einheiten.filter((x) => x.id !== e?.id));
  const saetze = liste.reduce((a, v) => a + v.saetze, 0);
  // Reduzierte Sätze einer leichteren Woche dürfen nicht zum Maß für normale Wochen werden.
  const folgt = !e || stand.einheiten.some((x) => x.datum > e.datum && vorlageVon(x) === vorlageVon(e));
  const leichteWoche = folgt && e?.leichter && !e.lauf, nurEinmal = !folgt || leichteWoche;
  return (
    <Blatt key="form" titel={e ? 'Anpassen' : 'Eigene Einheit'} schliesse={zu}>
      {!e?.lauf && <input className="textfeld" type="text" maxLength={40} placeholder="Name, zum Beispiel Brust und Arme" aria-label="Name der Einheit" value={titel} onChange={(x) => setzeTitel(x.target.value)} />}
      {e?.lauf ? (
        <Schritte name="Strecke" text={`${zahl(km)} km`} aendere={(r) => setzeKm(Math.min(GRENZEN.km[1], Math.max(GRENZEN.km[0], km + r * 0.5)))} />
      ) : (
        <>
          <h3>Übungen{saetze > 0 && <span className="leise nebenbei">{saetze} Sätze, etwa {geschaetzteMinuten(liste, uebungen)} Min.</span>}</h3>
          <ul className="uebungsliste">
            {liste.map((v, i) => (
              <Zeile key={v.uebungId} v={v} u={uebungen.get(v.uebungId)} offen={offen === v.uebungId} erste={i === 0} letzte={i === liste.length - 1}
                klappe={() => setzeOffen(offen === v.uebungId ? undefined : v.uebungId)}
                setze={(neu) => setzeListe(liste.map((x) => (x.uebungId === neu.uebungId ? neu : x)))}
                schiebe={(r) => { const neu = [...liste]; [neu[i], neu[i + r]] = [neu[i + r]!, neu[i]!]; setzeListe(neu); }}
                tausche={() => setzeAuswahl({ statt: v.uebungId })}
                entferne={() => setzeListe(liste.filter((x) => x !== v))} />
            ))}
          </ul>
          <button className="textknopf" onClick={() => setzeAuswahl({})}>Übung hinzufügen</button>
        </>
      )}
      <h3>Wochentag</h3>
      <div className="tagwahl" role="group" aria-label="Wochentag">
        {TAGE.map((name, i) => <button key={name} aria-label={name} aria-pressed={i === tag} disabled={plusTage(montag, i) < heute && i !== ersterTag} onClick={() => setzeTag(i)}>{name.slice(0, 2)}</button>)}
      </div>
      {!e?.lauf && (
        <div className="zeile"><span id="pflicht">Zählt zur Trainingstreue</span>
          <button className="schalter" role="switch" aria-labelledby="pflicht" aria-checked={!optional} onClick={() => setzeOptional(!optional)}><i /></button></div>
      )}
      {warnung && <p className="meldung"><Symbol name="achtung" /><span>{warnung}</span></p>}
      {leichteWoche && <p className="leise">Diese Woche ist leichter und hat weniger Sätze. Dauerhaft änderst du die Einheit in einer normalen Woche.</p>}
      {fehler && <p className="meldung fehler" role="alert">Das wurde nicht gespeichert. Tippe noch einmal.</p>}
      {!nurEinmal && <button className="knopf" disabled={!gueltig || (!!e && !geaendert)} onClick={() => void speichere(true)}>{e ? 'Ab jetzt immer' : 'Jede Woche'}</button>}
      <button className={`knopf${nurEinmal ? '' : ' zweit'}`} disabled={!gueltig || (!!e && !geaendert)} onClick={() => void speichere(false)}>{!folgt ? 'Speichern' : e ? 'Nur dieses Mal' : `Nur am ${tagKurz(datum)}`}</button>
      {e && <button className="textknopf" onClick={() => setzeFrage('streichen')}>Aus dem Plan nehmen</button>}
    </Blatt>
  );
}
