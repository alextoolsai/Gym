import { useState } from 'react';
import { Blatt } from '../bausteine/Blatt';
import { Schritte } from '../bausteine/Schritte';
import { Symbol } from '../bausteine/Symbol';
import { LAUFNAME } from '../daten/plan';
import { EINHEITEN } from '../daten/muster';
import type { Planwunsch, Uebung, UebungsVorgabe } from '../db/typen';
import { TAGE } from '../regeln/datum';
import { bilanz, EINHEITENVORSCHLAEGE, neueId, schlageEinheitVor, vorgabeZumZiel, type Vorlage } from '../regeln/planer';
import { aendereVorgabe, GRENZEN, schwereBeine, standardVorgabe, type Feld } from '../regeln/planung';
import type { Profil } from '../regeln/profil';
import { SCHWELLEN } from '../regeln/schwellen';
import { zahl, zeitText } from '../regeln/text';
import { bereichText, geschaetzteMinuten } from '../regeln/training';
import { istKraft } from '../regeln/uebungen';
import { Uebungswahl } from './Uebungswahl';

type Alle = ReadonlyMap<string, Uebung>;
interface Rahmen { uebungen: Alle; wunsch: Planwunsch; profil: Profil }

function Uebungszeile({ v, u, offen, erste, letzte, einzige, klappe, setze, schiebe, tausche, entferne }: {
  v: UebungsVorgabe; u: Uebung | undefined; offen: boolean; erste: boolean; letzte: boolean; einzige: boolean;
  klappe: () => void; setze: (v: UebungsVorgabe) => void; schiebe: (r: 1 | -1) => void; tausche: () => void; entferne: () => void;
}) {
  const art = u?.messart ?? 'gewicht', text = (n: number) => (art === 'sekunden' ? zeitText(n) : `${n}`), pause = v.pauseSek ?? u?.pauseSek ?? 90;
  const stelle = (f: Feld) => (r: 1 | -1) => setze(aendereVorgabe(v, f, r, art));
  return (
    <li className={offen ? 'offen' : undefined}>
      <div className="satzzeile">
        <button aria-expanded={offen} onClick={klappe}><b>{u?.name}</b><span className="leise klein">{bereichText(v, art === 'sekunden')}{art === 'sekunden' ? '' : ' Wdh.'}{u?.jeSeite ? ' je Seite' : ''}</span></button>
        <div className="stufen" role="group" aria-label={`Sätze ${u?.name}`}>
          <button aria-label={`${u?.name}: ein Satz weniger`} disabled={v.saetze <= 1} onClick={() => stelle('saetze')(-1)}><Symbol name="minus" /></button>
          <output><b>{v.saetze}</b><span className="leise">{v.saetze === 1 ? 'Satz' : 'Sätze'}</span></output>
          <button aria-label={`${u?.name}: ein Satz mehr`} disabled={v.saetze >= GRENZEN.saetze[1]} onClick={() => stelle('saetze')(1)}><Symbol name="plus" /></button>
        </div>
      </div>
      {offen && (
        <div className="feinheiten">
          <Schritte name={art === 'sekunden' ? 'Zeit von' : 'Wdh. von'} text={text(v.von)} aendere={stelle('von')} />
          <Schritte name={art === 'sekunden' ? 'Zeit bis' : 'Wdh. bis'} text={text(v.bis)} aendere={stelle('bis')} />
          <Schritte name="Pause" text={zeitText(pause)} aendere={(r) => setze({ ...v, pauseSek: Math.min(300, Math.max(15, pause + r * 15)) })} />
          <div className="werkzeuge">
            <button aria-label="Nach oben" disabled={erste} onClick={() => schiebe(-1)}><Symbol name="hoch" /></button>
            <button aria-label="Nach unten" disabled={letzte} onClick={() => schiebe(1)}><Symbol name="runter" /></button>
            <button onClick={tausche}>Tauschen</button>
            <button disabled={einzige} onClick={entferne}>Entfernen</button>
          </div>
          {einzige && <p className="leise klein absatzklein">Eine Übung muss bleiben. Lösch sonst die ganze Einheit.</p>}
        </div>
      )}
    </li>
  );
}

function Einheitskarte({ v, r, offen, belegt, klappe, setze, legeAuf, loesche, verdopple }: {
  v: Vorlage; r: Rahmen; offen: boolean; belegt: Vorlage[]; klappe: () => void; setze: (v: Vorlage) => void; legeAuf: (tag: number) => void; loesche: () => void; verdopple: () => void;
}) {
  const [zeile, setzeZeile] = useState<string>(), [wahl, setzeWahl] = useState<{ statt?: string }>(), [dazu, setzeDazu] = useState(0);
  const { uebungen: alle } = r, saetze = v.uebungen.reduce((a, x) => a + x.saetze, 0), statt = wahl?.statt ? alle.get(wahl.statt) : undefined;
  const neu = (u: Uebung) => vorgabeZumZiel(u, r.wunsch, r.profil) ?? standardVorgabe(u);
  const setzeListe = (uebungen: UebungsVorgabe[]) => setze({ ...v, uebungen });
  const vorLauf = v.uebungen.length > 0 && schwereBeine({ typ: 'kraft', titel: v.titel, uebungen: v.uebungen, leichter: false }) && belegt.some((x) => x.lauf && x.tag === (v.tag + 1) % 7);
  const zu = () => { setzeWahl(undefined); setzeDazu(0); };
  return (
    <section className={`karte eng einheit${offen ? ' offen' : ''}`}>
      <button className="eintrag" aria-expanded={offen} onClick={klappe}>
        <span className="tag"><b>{TAGE[v.tag]!.slice(0, 2)}</b></span>
        <span><b>{v.titel}</b><span className="leise klein">{v.lauf ? `${zahl(v.lauf.km)} km` : v.uebungen.length ? `${v.uebungen.length} ${v.uebungen.length === 1 ? 'Übung' : 'Übungen'}, ${saetze} Sätze, ${geschaetzteMinuten(v.uebungen, alle)} Min.` : 'Noch leer'}{v.optional ? ', freiwillig' : ''}</span></span>
        <Symbol name="runter" />
      </button>
      {offen && (
        <div className="einheitinhalt">
          {v.lauf ? <Schritte name="Nächste Strecke" text={`${zahl(v.lauf.km)} km`} aendere={(x) => setze({ ...v, lauf: { ...v.lauf!, km: Math.min(GRENZEN.km[1], Math.max(GRENZEN.km[0], v.lauf!.km + x * 0.5)) } })} /> : (
            <>
              <ul className="satzliste">
                {v.uebungen.map((x, i) => (
                  <Uebungszeile key={x.uebungId} v={x} u={alle.get(x.uebungId)} offen={zeile === x.uebungId} erste={i === 0} letzte={i === v.uebungen.length - 1} einzige={v.uebungen.length === 1}
                    klappe={() => setzeZeile(zeile === x.uebungId ? undefined : x.uebungId)}
                    setze={(n) => setzeListe(v.uebungen.map((y) => (y === x ? n : y)))}
                    schiebe={(d) => { const l = [...v.uebungen]; [l[i], l[i + d]] = [l[i + d]!, l[i]!]; setzeListe(l); }}
                    tausche={() => setzeWahl({ statt: x.uebungId })}
                    entferne={() => setzeListe(v.uebungen.filter((y) => y !== x))} />
                ))}
              </ul>
              <button className="knopf zweit" onClick={() => setzeWahl({})}>Übungen hinzufügen</button>
            </>
          )}
          {vorLauf && <p className="meldung"><Symbol name="achtung" /><span>Schwere Beine am Tag vor dem Lauf. Ein Tag Abstand ist besser für Knie und Erholung.</span></p>}
          <h3>Wochentag</h3>
          <div className="tagwahl" role="group" aria-label="Wochentag">{TAGE.map((n, i) => <button key={n} aria-label={n} aria-pressed={i === v.tag} onClick={() => legeAuf(i)}>{n.slice(0, 2)}</button>)}</div>
          {!v.lauf && (
            <>
              <h3>Name</h3>
              <input className="textfeld" type="text" maxLength={40} aria-label="Name der Einheit" value={v.titel} onChange={(e) => setze({ ...v, titel: e.target.value })} />
            </>
          )}
          <div className="zeile"><span id={`p${v.id}`}>Zählt zur Trainingstreue</span><button className="schalter" role="switch" aria-labelledby={`p${v.id}`} aria-checked={!v.optional} onClick={() => setze({ ...v, optional: !v.optional })}><i /></button></div>
          <div className="nebeneinander">
            <button className="textknopf" disabled={!v.lauf && !v.uebungen.length} onClick={verdopple}>Verdoppeln</button>
            <button className="textknopf rot" onClick={loesche}>Einheit löschen</button>
          </div>
        </div>
      )}
      {wahl && (
        <Blatt titel={statt ? `Statt ${statt.name}` : v.titel} schliesse={zu}>
          {!statt && <p className="leise" role="status">{dazu ? `${dazu} hinzugefügt. Tippe weitere an oder auf Fertig.` : 'Tippe alle Übungen an, die dazukommen sollen.'}</p>}
          <Uebungswahl statt={statt} ohne={v.uebungen.map((x) => x.uebungId)} waehle={(u) => {
            if (!statt) { setzeListe([...v.uebungen, neu(u)]); setzeDazu(dazu + 1); return; }
            setzeListe(v.uebungen.map((x) => (x.uebungId === statt.id ? { ...neu(u), ...(istKraft(u) && istKraft(statt) ? { saetze: x.saetze } : {}) } : x)));
            setzeZeile(undefined);
            zu();
          }} />
          {!statt && <button className="knopf haftend" onClick={zu}>Fertig</button>}
        </Blatt>
      )}
    </section>
  );
}

/** Sätze pro Woche und Muskel gegen den Bereich, der zu Ziel und Erfahrung passt. */
export function Muskelbilanz({ woche, r }: { woche: Vorlage[]; r: Rahmen }) {
  const [offen, setzeOffen] = useState(false);
  const b = bilanz(woche, r.uebungen, r.wunsch.haupt, r.profil.erfahrung), wenig = b.filter((x) => x.stand === 'wenig'), viel = b.filter((x) => x.stand === 'viel'), max = Math.max(24, ...b.map((x) => x.saetze));
  return (
    <section className="karte eng bilanz">
      <button className="eintrag" aria-expanded={offen} onClick={() => setzeOffen(!offen)}>
        <span><b>{b.length - wenig.length - viel.length} von {b.length} Muskeln im Zielbereich</b><span className="leise klein">{wenig.length ? `Wenig: ${wenig.map((x) => x.muskel).join(', ')}` : viel.length ? `Viel: ${viel.map((x) => x.muskel).join(', ')}` : 'Jeder Muskel bekommt genug Sätze.'}</span></span><Symbol name={offen ? 'hoch' : 'runter'} />
      </button>
      {offen && (
        <>
          <ul>{b.map((x) => (
            <li key={x.muskel} className={x.stand}>
              <span>{x.muskel}</span>
              <span className="messband" aria-hidden="true"><u style={{ left: `${(x.von / max) * 100}%`, width: `${((x.bis - x.von) / max) * 100}%` }} /><i style={{ width: `${(x.saetze / max) * 100}%` }} /></span>
              <span className="klein">{zahl(x.saetze, 1)}<span className="versteckt"> Sätze, {{ wenig: 'wenig', gut: 'im Zielbereich', viel: 'viel' }[x.stand]}</span></span>
            </li>
          ))}</ul>
          <p className="leise klein">Sätze pro Woche. Das helle Feld ist der Bereich für dein Ziel und deine Erfahrung. Muskeln, die nur mitarbeiten, zählen halb.</p>
        </>
      )}
    </section>
  );
}

/** Eine Trainingswoche zum Bearbeiten. Gilt im Fragebogen für den Entwurf, im Reiter Plan für alle kommenden Wochen. */
export function Wocheneditor({ woche, setze, ...r }: Rahmen & { woche: Vorlage[]; setze: (w: Vorlage[]) => void }) {
  const [offen, setzeOffen] = useState<string>(), [neu, setzeNeu] = useState(false), [weg, setzeWeg] = useState<Vorlage>();
  const sortiert = [...woche].sort((a, b) => a.tag - b.tag), frei = [0, 2, 4, 1, 3, 5, 6].find((t) => !woche.some((v) => v.tag === t)) ?? 0;
  const fuegeHinzu = (v: Omit<Vorlage, 'id' | 'tag'>) => { const id = neueId(); setze([...woche, { ...v, id, tag: frei }]); setzeOffen(id); setzeNeu(false); };
  return (
    <>
      {sortiert.map((v) => (
        <Einheitskarte key={v.id} v={v} r={r} offen={offen === v.id} belegt={woche} klappe={() => setzeOffen(offen === v.id ? undefined : v.id)}
          setze={(n) => setze(woche.map((x) => (x.id === v.id ? n : x)))}
          // Liegt dort schon eine Einheit gleicher Art, tauschen beide den Tag.
          legeAuf={(tag) => setze(woche.map((x) => (x.id === v.id ? { ...x, tag } : x.tag === tag && !x.lauf === !v.lauf ? { ...x, tag: v.tag } : x)))}
          verdopple={() => { const id = neueId(); setze([...woche, { ...v, id, tag: frei, titel: v.lauf ? v.titel : `${v.titel} 2`, uebungen: v.uebungen.map((x) => ({ ...x })) }]); setzeOffen(id); }}
          loesche={() => setzeWeg(v)} />
      ))}
      <button className="knopf zweit umrandet" onClick={() => setzeNeu(true)}><Symbol name="plus" />Einheit hinzufügen</button>
      {neu && (
        <Blatt titel="Neue Einheit" schliesse={() => setzeNeu(false)}>
          <p className="leise">Kommt auf {TAGE[frei]}, der Tag lässt sich danach ändern.</p>
          <h3>Fertiger Vorschlag</h3>
          <div className="auswahlknoepfe zwei">{EINHEITENVORSCHLAEGE.map((k) => <button key={k} onClick={() => fuegeHinzu({ ...schlageEinheitVor(k, r.wunsch, r.profil, r.uebungen), titel: EINHEITEN[k]!.titel.replace(/ [AB]$/, '') })}>{EINHEITEN[k]!.titel.replace(/ [AB]$/, '')}</button>)}</div>
          <button className="knopf" onClick={() => fuegeHinzu({ titel: 'Mein Training', uebungen: [], optional: false })}>Leere Einheit</button>
          <button className="knopf zweit" onClick={() => fuegeHinzu({ titel: LAUFNAME.locker, uebungen: [], optional: false, lauf: { typ: 'locker', km: SCHWELLEN.laufplan.startKm } })}>Lockerer Lauf</button>
        </Blatt>
      )}
      {weg && (
        <Blatt titel={`${weg.titel} löschen?`} schliesse={() => setzeWeg(undefined)}>
          <p className="leise">Die Einheit fällt in allen kommenden Wochen weg. Was du schon trainiert hast, bleibt.</p>
          <button className="knopf warnung" onClick={() => { setze(woche.filter((x) => x.id !== weg.id)); setzeWeg(undefined); }}>Löschen</button>
          <button className="knopf zweit" onClick={() => setzeWeg(undefined)}>Behalten</button>
        </Blatt>
      )}
    </>
  );
}
