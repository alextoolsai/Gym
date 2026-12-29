import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Blatt } from '../bausteine/Blatt';
import { useEinstellungen, useHeute, useProfil, useUebungen } from '../bausteine/daten';
import { Symbol } from '../bausteine/Symbol';
import { Tasten } from '../bausteine/Tasten';
import { Zusammenfassung } from '../bausteine/Zusammenfassung';
import { db } from '../db/db';
import { aendereSatz, beendeWorkout, loescheSatz, loescheWorkout, saetzeVon, speichereSatz, type SatzWerte } from '../db/training';
import type { EinstellungsWerte, Satz, Uebung, UebungsVorgabe, Workout as WorkoutDaten } from '../db/typen';
import { GeraeteBuehne } from '../geraete/GeraeteBuehne';
import { liesZahl, tippeZahl, type Taste } from '../regeln/eingabe';
import { gewichtsliste, naechsterIndex, naechsteStufe, passt, scheibenVorrat, stangenGewicht, zerlege } from '../regeln/gewichte';
import { dauer, zahl } from '../regeln/text';
import { empfehle, vorausgefuellt } from '../regeln/steigerung';
import { sitzungenVon } from '../db/planer';
import { bereichText, fuelleVor, satzText, vorgabeText } from '../regeln/training';
import { istKraft } from '../regeln/uebungen';
import { startgewicht, type Profil } from '../regeln/profil';
import { standardVorgabe, zeitSchritt } from '../regeln/planung';
import { tauscheImWorkout } from '../db/planung';
import { Anleitung } from './Uebungen';
import { Uebungswahl } from './Uebungswahl';

const ABSTUFUNGEN = [1, 1.25, 2, 2.5, 5];
const START_KG = { langhantel: undefined, kurzhantel: 10, block: 20, ohne: undefined };
type Geraet = Pick<EinstellungsWerte, 'stangeKg' | 'kurzhantelSchrittKg' | 'scheibe25'>;

/* ---------- Pausentimer ---------- */
function Pause({ bis, beende }: { bis: string | undefined; beende: () => void }) {
  const rest = () => (bis ? Math.ceil((Date.parse(bis) - Date.now()) / 1000) : 0);
  const [sek, setze] = useState(rest);
  useEffect(() => {
    setze(rest());
    if (!bis) return;
    const t = setInterval(() => setze(rest()), 250);
    return () => clearInterval(t);
  }, [bis]);
  if (!bis) return <span />;
  return <button className={`pause${sek <= 0 ? ' vorbei' : ''}`} aria-label={sek > 0 ? `Noch ${sek} Sekunden Pause. Antippen beendet sie.` : 'Pause vorbei'} onClick={beende}>{sek > 0 ? dauer(sek) : 'Los'}</button>;
}

/** Hält den Bildschirm während des Workouts an, wo das iPhone es zulässt. */
function useWachbleiben() {
  useEffect(() => {
    let sperre: WakeLockSentinel | undefined, aktiv = true;
    const hole = async () => {
      if (document.visibilityState !== 'visible') return;
      try { const s = await navigator.wakeLock?.request('screen'); if (aktiv) sperre = s; else void s?.release(); } catch { /* nicht erlaubt, dann eben ohne */ }
    };
    void hole();
    document.addEventListener('visibilitychange', hole);
    return () => { aktiv = false; document.removeEventListener('visibilitychange', hole); void sperre?.release(); };
  }, []);
}

/* ---------- Stoppuhr für Übungen auf Zeit ---------- */
function Stoppuhr({ sek, setze }: { sek: number; setze: (n: number) => void }) {
  const [seit, setzeSeit] = useState<number>();
  const [jetzt, setzeJetzt] = useState(0);
  useEffect(() => {
    if (!seit) return;
    const t = setInterval(() => setzeJetzt(Date.now()), 200);
    return () => clearInterval(t);
  }, [seit]);
  const lauf = seit ? Math.max(0, Math.floor((jetzt - seit) / 1000)) : sek;
  return (
    <>
      <b className={lauf >= 120 ? 'lang' : undefined}>{lauf < 120 ? lauf : dauer(lauf)}</b><span className="leise">{lauf < 120 ? 'Sekunden' : 'Minuten'}</span>
      <button className="uhr" onClick={() => { if (seit) { setze(Math.max(1, Math.round((Date.now() - seit) / 1000))); setzeSeit(undefined); } else { setzeJetzt(Date.now()); setzeSeit(Date.now()); } }}>{seit ? 'Stopp' : 'Stoppuhr starten'}</button>
    </>
  );
}

/* ---------- Eine Übung ---------- */
interface UebungProps {
  workout: WorkoutDaten; vorgabe: UebungsVorgabe; u: Uebung; geraet: Geraet; profil: Profil; heute: Satz[]; letztes: Satz[];
  naechsteName: string | undefined; weiter: () => void; bearbeitet: Satz | undefined; fertigBearbeitet: () => void;
}
function UebungErfassen({ workout, vorgabe, u, geraet, profil, heute, letztes, naechsteName, weiter, bearbeitet, fertigBearbeitet }: UebungProps) {
  const mitGewicht = u.messart === 'gewicht', art = u.geraetetyp, aufZeit = u.messart === 'sekunden';
  const vorrat = scheibenVorrat(geraet.scheibe25), geschaetzt = letztes.length ? undefined : startgewicht(u, profil, vorgabe.bis, geraet);
  const liste = art === 'kurzhantel' ? gewichtsliste(art, geraet.kurzhantelSchrittKg) : art === 'block' ? gewichtsliste(art, u.abstufungKg ?? 5) : undefined;
  const start = bearbeitet
    ? { ...(bearbeitet.gewichtKg !== undefined ? { gewichtKg: bearbeitet.gewichtKg } : {}), menge: bearbeitet.sekunden ?? bearbeitet.wiederholungen ?? vorgabe.von }
    : fuelleVor({ vorgabe, heute, letztes, startKg: mitGewicht ? (geschaetzt ?? START_KG[art] ?? geraet.stangeKg) : undefined });

  const [gewicht, setzeGewichtRoh] = useState(start.gewichtKg ?? 0);
  const [scheiben, setzeScheiben] = useState(() => zerlege(start.gewichtKg ?? 0, geraet.stangeKg, vorrat));
  const [menge, setzeMenge] = useState(start.menge);
  const [reserve, setzeReserve] = useState(bearbeitet?.reserve);
  const [tastatur, setzeTastatur] = useState<string>();
  const [frisch, setzeFrisch] = useState(true);
  const [nochEiner, setzeNochEiner] = useState(false);
  const [fehler, setzeFehler] = useState(false);
  const gesperrt = useRef(false);

  const voll = !bearbeitet && heute.length >= vorgabe.saetze && !nochEiner;
  const setzeGewicht = (kg: number) => { setzeGewichtRoh(kg); if (art === 'langhantel') setzeScheiben(zerlege(kg, geraet.stangeKg, vorrat)); };
  const legeAuf = (neu: number[]) => { if (passt(neu)) { setzeScheiben(neu); setzeGewichtRoh(stangenGewicht(neu, geraet.stangeKg)); } };
  const nimmAb = (kg: number) => { const i = scheiben.lastIndexOf(kg); if (i >= 0) legeAuf(scheiben.filter((_, j) => j !== i)); };
  const stufe = (r: 1 | -1) => setzeGewicht(naechsteStufe(gewicht, r, liste ? { liste } : { stangeKg: geraet.stangeKg }));
  const index = liste ? naechsterIndex(liste, gewicht) : 0;
  const gezeigt = liste ? liste[index]! : stangenGewicht(scheiben, geraet.stangeKg);
  const einheit = aufZeit ? (menge < 120 ? 'Sek.' : 'Min.') : 'Wdh.', schritt = (r: 1 | -1) => (aufZeit ? zeitSchritt(menge, r) : 1);

  async function speichere() {
    if (gesperrt.current) return;
    gesperrt.current = true;
    const werte: SatzWerte = { ...(mitGewicht ? { gewichtKg: gewicht } : {}), ...(aufZeit ? { sekunden: menge } : { wiederholungen: menge }), ...(reserve !== undefined ? { reserve } : {}) };
    try {
      setzeFehler(false);
      if (bearbeitet) { await aendereSatz(db, bearbeitet.id, werte); fertigBearbeitet(); }
      else await speichereSatz(db, workout.id, u.id, werte, vorgabe.pauseSek ?? u.pauseSek, new Date());
    } catch { setzeFehler(true); }
    // Ein versehentlicher Doppeltipp darf keinen zweiten Satz speichern.
    setTimeout(() => { gesperrt.current = false; }, 500);
  }
  // Nach jedem gespeicherten Satz die Werte für den nächsten einsetzen.
  const anzahl = useRef(heute.length);
  useEffect(() => {
    if (anzahl.current === heute.length) return;
    const dazu = heute.length > anzahl.current;
    anzahl.current = heute.length;
    if (!dazu) return;
    gesperrt.current = true;
    setTimeout(() => { gesperrt.current = false; }, 500);
    const v = fuelleVor({ vorgabe, heute, letztes });
    if (v.gewichtKg !== undefined && v.gewichtKg !== gewicht) setzeGewicht(v.gewichtKg);
    setzeMenge(v.menge);
    setzeReserve(undefined);
    setzeNochEiner(false);
  }, [heute.length]);

  const hinweis = geschaetzt !== undefined && !heute.length && gewicht === geschaetzt ? `Einstieg aus deinem Profil. Schaffst du mehr als ${vorgabe.bis}, leg zu.` : Math.abs(gezeigt - gewicht) > 0.001 ? `Gespeichert wird ${zahl(gewicht)} kg. Das Bild zeigt ${zahl(gezeigt)} kg.`
    : art === 'langhantel' ? (scheiben.length ? `Stange ${zahl(geraet.stangeKg)} + je Seite ${scheiben.map((s) => zahl(s)).join(' + ')}` : `Nur die Stange, ${zahl(geraet.stangeKg)} kg`)
      : art === 'kurzhantel' ? (u.equipment[0] === 'Kettlebell' ? 'Gewicht der Kettlebell' : 'Gewicht pro Hantel') : u.hilfsgewicht ? 'So viel hilft dir die Maschine' : 'Block ziehen oder antippen';
  const text = zahl(gewicht);
  return (
    <>
      {mitGewicht ? (
        <>
          <GeraeteBuehne beschreibung={`${u.name}, ${text} kg`} waehle={(i) => liste && setzeGewicht(liste[i]!)} nimmAb={nimmAb}
            szene={art === 'langhantel' ? { art, scheiben } : { art: art === 'kurzhantel' ? art : 'block', liste: liste!, index }} />
          <div className="gewicht">
            <button className="rund gross" aria-label="Weniger Gewicht" onClick={() => stufe(-1)}><Symbol name="minus" /></button>
            <button className="wert" aria-label={`Gewicht von Hand eingeben, jetzt ${text} kg`} onClick={() => { setzeTastatur(text); setzeFrisch(true); }}>
              <span style={{ fontSize: `${[1, 1, 1, 0.8, 0.76, 0.62][text.length] ?? 0.62}em` }}>{text}</span><small>kg</small>
            </button>
            <button className="rund gross" aria-label="Mehr Gewicht" onClick={() => stufe(1)}><Symbol name="plus" /></button>
          </div>
          <p className="ablage">{hinweis}</p>
        </>
      ) : (
        <div className="ohnegewicht">
          {aufZeit ? <Stoppuhr sek={menge} setze={setzeMenge} /> : <><b>{menge}</b><span className="leise">Wiederholungen{u.jeSeite ? ' je Seite' : ''}, ohne Gewicht</span></>}
        </div>
      )}
      <div className="eingabe">
        {mitGewicht && art === 'langhantel' && (
          <div className="scheiben">
            {vorrat.map((s) => {
              const n = scheiben.filter((x) => x === s).length;
              return (
                <button key={s} aria-label={`${zahl(s)} kg je Seite auflegen${n ? `, ${n} liegen auf` : ''}`} onClick={() => legeAuf([...scheiben, s].sort((a, b) => b - a))}>
                  <span style={{ '--d': `${{ 25: 58, 20: 56, 15: 52, 10: 48, 5: 44, 2.5: 41, 1.25: 39 }[s]}px` } as React.CSSProperties}><b>{zahl(s)}</b></span>{n > 0 && <em>{n}</em>}
                </button>
              );
            })}
          </div>
        )}
        {mitGewicht && art === 'block' && (
          <div className="abstufung" role="group" aria-label="Abstufung in kg">
            <span>Abstufung</span>
            {ABSTUFUNGEN.map((x) => (
              <button key={x} aria-pressed={u.abstufungKg === x} onClick={() => {
                const l = gewichtsliste('block', x);
                void db.uebungen.update(u.id, { abstufungKg: x });
                setzeGewicht(l[naechsterIndex(l, gewicht)]!);
              }}>{zahl(x)}</button>
            ))}
          </div>
        )}
        <div className="menge">
          <button className="rund gross" aria-label={aufZeit ? 'Weniger Zeit' : 'Weniger Wiederholungen'} onClick={() => setzeMenge(Math.max(1, menge - schritt(-1)))}><Symbol name="minus" /></button>
          <div aria-live="polite">{aufZeit && menge >= 120 ? dauer(menge) : menge}<small>{einheit}{u.jeSeite ? ' je Seite' : ''}</small></div>
          <button className="rund gross" aria-label={aufZeit ? 'Mehr Zeit' : 'Mehr Wiederholungen'} onClick={() => setzeMenge(Math.min(aufZeit ? 7200 : 999, menge + schritt(1)))}><Symbol name="plus" /></button>
        </div>
        {voll ? <button className="textknopf" onClick={() => setzeNochEiner(true)}>Noch einen Satz anhängen</button> : !aufZeit && istKraft(u) && (
          <div className="reserve" role="group" aria-label="Wiederholungen in Reserve">
            <span>Noch in Reserve</span>
            {[0, 1, 2, 3].map((i) => <button key={i} aria-pressed={reserve === i} onClick={() => setzeReserve(reserve === i ? undefined : i)}>{i}</button>)}
          </div>
        )}
        {fehler && <p className="meldung fehler" role="alert">Der Satz wurde nicht gespeichert. Tippe noch einmal.</p>}
        {voll
          ? <button className="knopf" onClick={() => { if (!gesperrt.current) weiter(); }}>{naechsteName ? `Weiter: ${naechsteName}` : 'Workout beenden'}</button>
          : <button className="knopf" onClick={() => void speichere()}>{bearbeitet ? `Satz ${bearbeitet.nummer} ändern` : 'Satz speichern'}</button>}
        {bearbeitet && <button className="textknopf" onClick={fertigBearbeitet}>Nicht ändern</button>}
      </div>
      {tastatur !== undefined && (
        <Blatt titel={art === 'kurzhantel' ? 'Gewicht pro Hantel' : u.hilfsgewicht ? 'Unterstützung' : 'Gesamtgewicht'} schliesse={() => setzeTastatur(undefined)}>
          <div className={`anzeige${frisch ? ' alt' : ''}`} aria-live="polite">{tastatur || '0'}<small>kg</small></div>
          <Tasten tippe={(t: Taste) => { setzeTastatur(tippeZahl(frisch ? '' : tastatur, t)); setzeFrisch(false); }} />
          <button className="knopf" disabled={!liesZahl(tastatur)} onClick={() => { setzeGewicht(liesZahl(tastatur)); setzeTastatur(undefined); }}>Übernehmen</button>
        </Blatt>
      )}
    </>
  );
}

/* ---------- Dehnen nach dem Workout ---------- */
const DEHNPLAN = ['dehnen-hueftbeuger', 'dehnen-beinrueckseite', 'dehnen-brust', 'offenes-buch'];
function Dehnen({ uebungen }: { uebungen: ReadonlyMap<string, Uebung> }) {
  const [offen, setzeOffen] = useState<Uebung>();
  const liste = DEHNPLAN.flatMap((id) => uebungen.get(id) ?? []);
  return (
    <section className="karte">
      <h2>Noch 10 Minuten dehnen</h2>
      <ul className="uebungsliste">{liste.map((u) => <li key={u.id}><button className="eintrag" onClick={() => setzeOffen(u)}><span><b>{u.name}</b><span className="leise">{vorgabeText(standardVorgabe(u), u)}</span></span><Symbol name="info" /></button></li>)}</ul>
      {offen && <Blatt titel={offen.name} schliesse={() => setzeOffen(undefined)}><Anleitung u={offen} /></Blatt>}
    </section>
  );
}

/* ---------- Ganzes Workout ---------- */
export default function Workout({ id, schliesse }: { id: string; schliesse: () => void }) {
  const w = useLiveQuery(async () => (await db.workouts.get(id)) ?? null, [id]);
  const saetze = useLiveQuery(() => saetzeVon(db, id), [id]);
  const uebungen = useUebungen(), geraet = useEinstellungen(), profil = useProfil(useHeute());
  const vorgabe = w?.uebungen[w.position], uebungId = vorgabe?.uebungId;
  const letztes = useLiveQuery(async () => (uebungId ? { uebungId, daten: (await sitzungenVon(db, uebungId)).filter((x) => x.workoutId !== id) } : undefined), [uebungId, id]);
  const [blatt, setzeBlatt] = useState<'info' | 'ende' | 'tausch'>();
  const [bearbeitet, setzeBearbeitet] = useState<Satz>();
  useWachbleiben();

  // Ab sechs Übungen lässt sich die Leiste schieben; die aktuelle Übung bleibt sichtbar.
  const leiste = useRef<HTMLDivElement>(null), position = w?.position;
  useEffect(() => {
    const l = leiste.current, b = l?.querySelector<HTMLElement>('[aria-current]');
    if (l && b) l.scrollTo({ left: b.offsetLeft - l.offsetLeft - (l.clientWidth - b.offsetWidth) / 2 });
  }, [position, !!uebungen, !!saetze, !!geraet, !!profil]);

  const weg = w === null;
  useEffect(() => { if (weg) schliesse(); }, [weg]);
  if (!w || !saetze || !uebungen || !geraet || !profil) return <div className="workout" />;

  if (w.status === 'abgeschlossen') {
    const minuten = Math.max(1, Math.round((Date.parse(w.beendetAm ?? w.begonnenAm) - Date.parse(w.begonnenAm)) / 60_000));
    return (
      <main className="workout abschluss">
        <h1 className="titel">{w.titel} gespeichert.</h1>
        <p className="leise einzug">{saetze.length === 1 ? '1 Satz' : `${saetze.length} Sätze`} in {minuten} Min.</p>
        <section className="karte"><Zusammenfassung workout={w} /></section>
        <Dehnen uebungen={uebungen} />
        <button className="knopf" onClick={schliesse}>Fertig</button>
      </main>
    );
  }

  const u = uebungId ? uebungen.get(uebungId) : undefined;
  const heute = saetze.filter((s) => s.uebungId === uebungId), voll = !!vorgabe && heute.length >= vorgabe.saetze;
  const offen = w.uebungen.filter((v) => saetze.filter((s) => s.uebungId === v.uebungId).length < v.saetze);
  const geheZu = (position: number) => { setzeBearbeitet(undefined); void db.workouts.update(id, { position }); };
  const beende = () => void beendeWorkout(db, id, new Date());
  const danach = w.uebungen[w.position + 1];
  const damals = letztes?.uebungId === uebungId ? (letztes?.daten.at(-1)?.saetze ?? []) : undefined;
  const rat = u && vorgabe && damals ? empfehle({ u, vorgabe, verlauf: letztes!.daten, heute: w.datum, leichter: w.leichtereWoche, geraet }) : undefined;
  const vergleich = damals?.[heute.length] ?? damals?.at(-1);
  const ziel = vorgabe && `${bereichText(vorgabe, u?.messart === 'sekunden')}${u?.messart === 'sekunden' ? '' : ' Wdh.'}`;

  return (
    <main className="workout">
      <div className="oben">
        <button className="rund" aria-label="Workout unterbrechen oder beenden" onClick={() => setzeBlatt('ende')}><Symbol name="runter" /></button>
        <div className="fortschritt" ref={leiste}>
          {w.uebungen.map((v, i) => {
            const n = saetze.filter((s) => s.uebungId === v.uebungId).length;
            return <button key={v.uebungId} aria-label={`Zu ${uebungen.get(v.uebungId)?.name}, ${n} von ${v.saetze} Sätzen`} aria-current={i === w.position ? 'step' : undefined} onClick={() => geheZu(i)}><i><u style={{ width: `${Math.min(1, n / v.saetze) * 100}%` }} /></i></button>;
          })}
        </div>
        <Pause bis={w.pauseBis} beende={() => void db.workouts.where('id').equals(id).modify((x) => { delete x.pauseBis; })} />
      </div>
      {u && vorgabe && damals && (
        <>
          <button className="uebungskopf" onClick={() => setzeBlatt('info')}>
            <h1>{u.name}<Symbol name="info" /></h1>
            <p className="leise">{bearbeitet ? `Satz ${bearbeitet.nummer} ändern` : voll ? (heute.length === 1 ? 'Satz gespeichert' : `Alle ${heute.length} Sätze gespeichert`)
              : <>Satz {heute.length + 1} von {vorgabe.saetze}, {rat ? rat.kurz(heute.length) : vergleich ? `letztes Mal ${satzText(vergleich, u)}` : `Ziel ${ziel}`}</>}</p>
          </button>
          <UebungErfassen key={`${u.id}/${bearbeitet?.id ?? ''}`} workout={w} vorgabe={vorgabe} u={u} geraet={geraet} profil={profil} heute={heute} letztes={rat ? vorausgefuellt(rat, damals) : damals}
            naechsteName={danach && uebungen.get(danach.uebungId)?.name} weiter={() => { if (danach) geheZu(w.position + 1); else if (offen.length) setzeBlatt('ende'); else beende(); }}
            bearbeitet={bearbeitet} fertigBearbeitet={() => setzeBearbeitet(undefined)} />
        </>
      )}
      {blatt === 'info' && u && vorgabe && (
        <Blatt titel={u.name} schliesse={() => setzeBlatt(undefined)}>
          <p className="leise">Ziel: {ziel}{u.jeSeite ? ' je Seite' : ''}{istKraft(u) && u.messart !== 'sekunden' ? ', am Ende noch 1–3 in Reserve' : ''}.</p>
          {rat && <p className="absatz">{rat.grund}</p>}
          {heute.length > 0 && (
            <ul className="saetze">
              {heute.map((s) => (
                <li key={s.id}><span><b>Satz {s.nummer}</b> {satzText(s, u)}{s.reserve !== undefined ? `, ${s.reserve} in Reserve` : ''}</span>
                  <button onClick={() => { setzeBearbeitet(s); setzeBlatt(undefined); }}>Ändern</button>
                  <button aria-label={`Satz ${s.nummer} löschen`} onClick={() => { setzeBearbeitet(undefined); void loescheSatz(db, s.id); }}><Symbol name="zu" /></button></li>
              ))}
            </ul>
          )}
          {damals && damals.length > 0 && <p className="absatz"><span className="leise">Letztes Mal: </span>{damals.map((s) => satzText(s, u)).join(', ')}</p>}
          <Anleitung u={u} />
          {heute.length === 0 && <button className="knopf zweit" onClick={() => setzeBlatt('tausch')}>Heute gegen eine andere tauschen</button>}
        </Blatt>
      )}
      {blatt === 'tausch' && u && vorgabe && (
        <Blatt titel={`Statt ${u.name}`} schliesse={() => setzeBlatt(undefined)}>
          <p className="leise">Gilt nur für dieses Workout.</p>
          <Uebungswahl statt={u} unterwegs={w.unterwegs} ohne={w.uebungen.map((v) => v.uebungId)} waehle={(neu) => void tauscheImWorkout(db, id, u.id, { ...standardVorgabe(neu), saetze: vorgabe.saetze }).then(() => setzeBlatt(undefined))} />
        </Blatt>
      )}
      {blatt === 'ende' && (
        <Blatt titel="Workout" schliesse={() => setzeBlatt(undefined)}>
          <p className="leise">{saetze.length === 0 ? 'Du hast noch keinen Satz gespeichert.' : offen.length === 0 ? 'Alle Sätze sind gespeichert.' : `Noch offen: ${offen.map((v) => uebungen.get(v.uebungId)?.name).join(', ')}.`}</p>
          <button className="knopf" onClick={() => setzeBlatt(undefined)}>Weiter trainieren</button>
          <button className="knopf zweit" onClick={schliesse}>Später fortsetzen</button>
          {saetze.length > 0
            ? <button className="knopf zweit" onClick={() => { setzeBlatt(undefined); beende(); }}>Jetzt beenden</button>
            : <button className="knopf zweit" onClick={() => void loescheWorkout(db, id)}>Workout verwerfen</button>}
        </Blatt>
      )}
    </main>
  );
}
