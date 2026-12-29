import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Blatt, Vollbild } from '../bausteine/Blatt';
import { usePlan, useProfil, useUebungen } from '../bausteine/daten';
import { Schritte } from '../bausteine/Schritte';
import { Symbol } from '../bausteine/Symbol';
import { SCHWERPUNKTE } from '../daten/muster';
import { db } from '../db/db';
import { uebernimmPlan } from '../db/planer';
import type { Hauptziel, Mischung, Planwunsch, Schwerpunkt, Trainingsort, Zielvorgabe } from '../db/typen';
import { montagVon, plusTage, TAGE, tagKurz } from '../regeln/datum';
import { artenAm, gruende, grundtempo, HAUPTZIELE, LAUFZEITEN, mische, mischungFuer, MINUTEN, ORTE, startKm, TAGE_GRENZEN, vorgabeWunsch, wochenVorlage, WOCHEN, wunschVon, type Vorlage } from '../regeln/planer';
import { bmiVon } from '../regeln/profil';
import { planEnde } from '../regeln/prognose';
import { SCHWELLEN } from '../regeln/schwellen';
import { zahl } from '../regeln/text';
import { schaetzeEin, schrittVon, STRECKEN, vorschlagsziel, zielarten } from '../regeln/ziel';
import { fehltText, ProfilFelder } from './Profil';
import { Muskelbilanz, Wocheneditor } from './Wocheneditor';

type Etappe = 'ziel' | 'profil' | 'schwerpunkt' | 'womit' | 'zeit' | 'termin' | 'plan';
const TITEL: Record<Etappe, string> = { ziel: 'Was willst du erreichen?', profil: 'Über dich', schwerpunkt: 'Was ist dir besonders wichtig?', womit: 'Womit willst du trainieren?', zeit: 'Wie viel Zeit hast du?', termin: 'Bis wann?', plan: 'Dein Plan' };
const ARTEN: Record<keyof Mischung, string> = { maschine: 'Maschinen und Kabel', frei: 'Freihanteln', koerper: 'Körpergewicht' };
const ZIELARTEN: Record<Zielvorgabe['art'] | 'keins', string> = { kraft: 'Kraft', gewicht: 'Körpergewicht', strecke: 'Laufstrecke', keins: 'Ohne Zahl' };

function Mischer({ ort, m, setze }: { ort: Trainingsort; m: Mischung; setze: (m: Mischung) => void }) {
  const arten = artenAm(ort), ohneKoerper: Mischung = ort === 'studio' ? { maschine: 50, frei: 50, koerper: 0 } : { maschine: 0, frei: 100, koerper: 0 };
  const gemischt: Mischung = ort === 'studio' ? { maschine: 40, frei: 40, koerper: 20 } : { maschine: 0, frei: 60, koerper: 40 };
  const stand = m.koerper === 0 ? 0 : m.koerper === 100 ? 2 : 1;
  return (
    <>
      <h3>Gewichte oder eigener Körper</h3>
      <div className="auswahlknoepfe drei" role="group" aria-label="Gewichte oder eigener Körper">
        {([['Gewichte', ohneKoerper], ['Gemischt', gemischt], ['Körper', { maschine: 0, frei: 0, koerper: 100 }]] as const).map(([n, w], i) => <button key={n} aria-pressed={stand === i} onClick={() => stand !== i && setze(w)}>{n}</button>)}
      </div>
      <h3>Verhältnis</h3>
      <div className="mischband" role="img" aria-label={arten.map((k) => `${ARTEN[k]} ${m[k]} Prozent`).join(', ')}>{arten.filter((k) => m[k] > 0).map((k) => <i key={k} className={k} style={{ flexGrow: m[k] }}>{m[k]} %</i>)}</div>
      {arten.map((k) => (
        <div className="zeile" key={k}><span className="mitpunkt"><i className={k} />{ARTEN[k]}</span><div className="stufen">
          <button aria-label={`${ARTEN[k]}: weniger`} disabled={m[k] <= 0} onClick={() => setze(mische(m, k, -1, arten))}><Symbol name="minus" /></button><output>{m[k]} %</output>
          <button aria-label={`${ARTEN[k]}: mehr`} disabled={m[k] >= 100} onClick={() => setze(mische(m, k, 1, arten))}><Symbol name="plus" /></button>
        </div></div>
      ))}
    </>
  );
}

/** Fragebogen vom Ziel bis zum fertigen Plan. Gespeichert wird der Plan erst mit dem Start. */
export function Planer({ heute, schliesse }: { heute: string; schliesse: () => void }) {
  const stand = usePlan(), uebungen = useUebungen(), profil = useProfil(heute), laeufe = useLiveQuery(() => db.laeufe.toArray());
  const [haupt, setzeHaupt] = useState<Hauptziel>(), [fest, setzeFest] = useState<Partial<Planwunsch>>({});
  const [zielart, setzeZielart] = useState<Zielvorgabe['art'] | 'keins'>(), [zielwert, setzeZielwert] = useState<number>();
  const [nr, setzeNr] = useState(0), [frage, setzeFrage] = useState<'start' | 'abbruch'>();
  const [entwurf, setzeEntwurf] = useState<{ aus: string; woche: Vorlage[] }>();
  const [fehler, setzeFehler] = useState(false), [arbeitet, setzeArbeitet] = useState(false);
  const letzter = useMemo(() => [...(stand?.plaene ?? [])].sort((a, b) => a.startdatum.localeCompare(b.startdatum)).at(-1), [stand?.plaene]);
  if (!stand || !uebungen || !profil || !laeufe) return null;

  const frueher = letzter && wunschVon(letzter, profil), ziel0 = haupt ?? frueher?.haupt;
  const grund = ziel0 && (frueher?.haupt === ziel0 ? frueher : vorgabeWunsch(ziel0, profil));
  const naechster = plusTage(montagVon(heute), 7);
  let w: Planwunsch | undefined;
  if (grund) {
    const { ziel: _alt, selbst: _selbst, ...ohne } = grund;
    w = { ...ohne, startKm: startKm(laeufe, heute) ?? ohne.startKm, ...fest };
    const arten = zielarten(w, profil), art = zielart === 'keins' ? undefined : zielart && arten.includes(zielart) ? zielart : arten[0], v = art && vorschlagsziel(art, w.wochen, w, profil);
    const z = art && (zielwert !== undefined && zielart === art ? { art, start: v?.start ?? (art === 'gewicht' ? profil.gewichtKg! : art === 'strecke' ? w.startKm : 0), wert: zielwert } : v);
    if (z) w = { ...w, ziel: z };
  }
  const etappen: Etappe[] = w?.selbst ? ['ziel', 'profil', 'zeit', 'termin', 'plan'] : ['ziel', 'profil', 'schwerpunkt', 'womit', 'zeit', 'termin', 'plan'];
  const etappe = etappen[nr]!, setze = (x: Partial<Planwunsch>) => setzeFest({ ...fest, ...x });
  const schluessel = JSON.stringify([w, profil.erfahrung, profil.beschwerden, profil.alter, profil.geschlecht, profil.gewichtKg, profil.groesseCm]);
  const weiter = () => {
    if (etappen[nr + 1] === 'plan' && w && entwurf?.aus !== schluessel) setzeEntwurf({ aus: schluessel, woche: wochenVorlage(w, profil, uebungen) });
    setzeNr(nr + 1);
  };
  const [min, max] = TAGE_GRENZEN.kraft, tageOk = !!w && w.krafttage.length >= min && w.krafttage.length <= max;
  const leer = entwurf?.woche.filter((v) => !v.lauf && !v.uebungen.length) ?? [], bereit = !!entwurf?.woche.length && !leer.length;

  const inhalt = () => {
    if (etappe === 'ziel') return (
      <>
        <div className="ziele" role="group" aria-label="Übergeordnetes Ziel">
          {(Object.keys(HAUPTZIELE) as Hauptziel[]).map((k) => (
            // Ein neues Ziel bringt seine eigenen Vorschläge mit. Nur Ort und Erstellungsart bleiben.
            <button key={k} aria-pressed={ziel0 === k} onClick={() => { if (ziel0 === k) return; setzeHaupt(k); setzeZielart(undefined); setzeZielwert(undefined); setzeFest({ ...(fest.selbst ? { selbst: true } : {}) }); }}>
              <span><b>{HAUPTZIELE[k].name}</b><span className="leise klein">{HAUPTZIELE[k].kurz}</span></span>{ziel0 === k && <Symbol name="haken" />}
            </button>
          ))}
        </div>
        <h3>Übungen</h3>
        <div className="auswahlknoepfe zwei" role="group" aria-label="Übungen">
          <button aria-pressed={!fest.selbst} onClick={() => setze({ selbst: false })}>Vorschlagen lassen</button><button aria-pressed={!!fest.selbst} onClick={() => setze({ selbst: true })}>Selbst wählen</button>
        </div>
        <p className="leise klein absatzklein">Einen Vorschlag kannst du am Ende Übung für Übung ändern.</p>
      </>
    );
    if (etappe === 'profil') return (
      <>
        <p className="einzug leise">Daraus entstehen Übungsauswahl, Umfang und Startgewichte. Alles bleibt auf diesem Gerät.</p>
        <section className="karte ohnerand"><ProfilFelder p={profil} heute={heute} /></section>
        <p className="leise klein mitte absatz">{fehltText(profil) ? `${fehltText(profil)} Ohne diese Angaben plant die App vorsichtiger.` : 'Alles da.'} Bei Vorerkrankungen oder in der Schwangerschaft kläre das Training vorher ärztlich ab.</p>
      </>
    );
    if (!w) return null;
    if (etappe === 'schwerpunkt') return (
      <>
        <p className="einzug leise">Bis zu zwei Bereiche. Sie stehen im Training vorn und bekommen mehr Sätze. Ohne Auswahl wird alles gleich trainiert.</p>
        <div className="auswahlknoepfe zwei hoch" role="group" aria-label="Schwerpunkte">
          {(Object.keys(SCHWERPUNKTE) as Schwerpunkt[]).map((k) => { const an = w!.schwerpunkte.includes(k); return <button key={k} aria-pressed={an} disabled={!an && w!.schwerpunkte.length >= 2} onClick={() => setze({ schwerpunkte: an ? w!.schwerpunkte.filter((x) => x !== k) : [...w!.schwerpunkte, k] })}>{SCHWERPUNKTE[k].name}</button>; })}
        </div>
        <section className="karte ohnerand absatz"><div className="zeile"><span id="bew">Beweglichkeit<span className="leise klein block">Eine Dehnübung am Ende jeder Einheit</span></span><button className="schalter" role="switch" aria-labelledby="bew" aria-checked={w.beweglich} onClick={() => setze({ beweglich: !w!.beweglich })}><i /></button></div></section>
      </>
    );
    if (etappe === 'womit') return (
      <>
        <div className="ziele knapp" role="group" aria-label="Ort">
          {(Object.keys(ORTE) as Trainingsort[]).map((k) => <button key={k} aria-pressed={w!.ort === k} onClick={() => w!.ort !== k && setze({ ort: k, mischung: mischungFuer(k, w!.mischung) })}><b>{ORTE[k][0]}</b><span className="leise klein">{ORTE[k][1]}</span></button>)}
        </div>
        {w.ort !== 'ohne' && <section className="karte ohnerand absatz"><Mischer ort={w.ort} m={w.mischung} setze={(mischung) => setze({ mischung })} /></section>}
      </>
    );
    if (etappe === 'zeit') {
      const schalte = (feld: 'krafttage' | 'ausdauertage', tag: number) => {
        const anderes = feld === 'krafttage' ? 'ausdauertage' : 'krafttage', liste = w![feld];
        setze({ [feld]: liste.includes(tag) ? liste.filter((t) => t !== tag) : [...liste, tag].sort((a, b) => a - b), [anderes]: w![anderes].filter((t) => t !== tag) });
      };
      const tagwahl = (feld: 'krafttage' | 'ausdauertage', name: string, hoechstens: number) => (
        <div className="tagwahl" role="group" aria-label={name}>{TAGE.map((t, i) => { const an = w![feld].includes(i); return <button key={t} aria-label={t} aria-pressed={an} disabled={!an && w![feld].length >= hoechstens} onClick={() => schalte(feld, i)}>{t.slice(0, 2)}</button>; })}</div>
      );
      const laufen = w.ausdauertage.length > 0 && w.ausdauerart === 'laufen';
      return (
        <>
          <section className="karte ohnerand">
            <h3>Krafttage<span className="leise nebenbei">{min} bis {max}</span></h3>
            {tagwahl('krafttage', 'Krafttage', max)}
            {!tageOk && <p className="leise klein">Wähle mindestens {min} Krafttage.</p>}
            <h3>Minuten pro Krafttag</h3>
            <div className="auswahlknoepfe fuenf" role="group" aria-label="Minuten pro Krafttag">{MINUTEN.map((n) => <button key={n} aria-pressed={w!.minuten === n} aria-label={`${n} Minuten`} onClick={() => setze({ minuten: n })}>{n}</button>)}</div>
          </section>
          <section className="karte ohnerand">
            <h3>Ausdauertage<span className="leise nebenbei">höchstens {TAGE_GRENZEN.ausdauer[1]}</span></h3>
            {tagwahl('ausdauertage', 'Ausdauertage', TAGE_GRENZEN.ausdauer[1])}
            {w.ausdauertage.length > 0 && (
              <div className="auswahlknoepfe zwei" role="group" aria-label="Art der Ausdauer">
                <button aria-pressed={laufen} onClick={() => setze({ ausdauerart: 'laufen' })}>Laufen</button><button aria-pressed={!laufen} onClick={() => setze({ ausdauerart: 'geraet' })}>{w.ort === 'studio' ? 'Rad und Crosstrainer' : 'Ohne Laufen'}</button>
              </div>
            )}
            {laufen && <Schritte name="So weit läufst du jetzt" text={`${zahl(w.startKm)} km`} aendere={(r) => setze({ startKm: Math.min(20, Math.max(1, w!.startKm + r * 0.5)) })} />}
            {laufen && profil.beschwerden.includes('knie') && w.ausdauertage.length > 1 && <p className="meldung"><Symbol name="achtung" /><span>Bei Knieproblemen ist ein Lauf pro Woche der bessere Einstieg. Rad und Crosstrainer schonen die Knie.</span></p>}
            {laufen && (bmiVon(profil) ?? 0) >= SCHWELLEN.gelenkschonendBmi && <p className="meldung"><Symbol name="achtung" /><span>Rad und Crosstrainer belasten deine Gelenke am Anfang deutlich weniger.</span></p>}
          </section>
          {w.krafttage.length + w.ausdauertage.length > 6 && <p className="meldung"><Symbol name="achtung" /><span>Ohne freien Tag erholst du dich schlechter. Lass mindestens einen frei.</span></p>}
        </>
      );
    }
    if (etappe === 'termin') {
      const arten = zielarten(w, profil), z = w.ziel, e = z && schaetzeEin(z, w.wochen, w, profil), ende = plusTage(naechster, w.wochen * 7 - 1);
      const stelle = (r: 1 | -1) => { if (!z) return; const s = STRECKEN.indexOf(z.wert), n = z.art === 'strecke' ? STRECKEN[Math.min(STRECKEN.length - 1, Math.max(0, s + r))]! : z.wert + r * schrittVon(z); setzeZielart(z.art); setzeZielwert(z.art === 'kraft' ? Math.min(100, Math.max(1, n)) : n); };
      const pruefe = e && 'text' in e ? undefined : e, realistisch = pruefe && Math.min(WOCHEN[1], Math.max(WOCHEN[0], pruefe.wochen));
      return (
        <>
          <section className="karte ohnerand">
            <h3>Messbares Ziel</h3>
            <div className="auswahlknoepfe links" role="group" aria-label="Messbares Ziel">{[...arten, 'keins' as const].map((a) => <button key={a} aria-pressed={a === 'keins' ? !z : z?.art === a} onClick={() => { setzeZielart(a); setzeZielwert(undefined); }}>{ZIELARTEN[a]}</button>)}</div>
            {z && (
              <div className="zielwahl">
                <button className="rund gross" aria-label="Weniger" onClick={() => stelle(-1)}><Symbol name="minus" /></button>
                <p aria-live="polite"><b>{z.art === 'kraft' ? `+${zahl(z.wert)}` : zahl(z.wert)}</b><small>{z.art === 'kraft' ? '%' : z.art === 'gewicht' ? 'kg' : 'km'}</small><span className="leise klein block">{z.art === 'kraft' ? 'mehr Kraft im Schnitt deiner Übungen' : z.art === 'gewicht' ? `jetzt ${zahl(z.start)} kg` : `jetzt ${zahl(z.start)} km`}</span></p>
                <button className="rund gross" aria-label="Mehr" onClick={() => stelle(1)}><Symbol name="plus" /></button>
              </div>
            )}
            {!z && zielart !== 'keins' && <p className="leise klein absatzklein">Für diesen Wert fehlt eine Angabe im Profil, oder er passt nicht zu dir.</p>}
          </section>
          <section className="karte ohnerand">
            <h3>Dauer</h3>
            <div className="auswahlknoepfe fuenf" role="group" aria-label="Dauer in Wochen">{LAUFZEITEN.map((n) => <button key={n} aria-label={`${n} Wochen`} aria-pressed={w!.wochen === n} onClick={() => setze({ wochen: n })}>{n}</button>)}</div>
            <Schritte name={`Bis ${tagKurz(ende)}`} text={`${w.wochen} Wo.`} aendere={(r) => setze({ wochen: Math.min(WOCHEN[1], Math.max(WOCHEN[0], w!.wochen + r)) })} />
          </section>
          {e && ('text' in e ? <p className="meldung fehler" role="alert"><Symbol name="achtung" /><span>{e.text}</span></p> : (
            <div className={`meldung urteil ${e.art === 'schnell' ? 'fehler' : e.art === 'realistisch' ? 'gut' : ''}`} role="status"><Symbol name={e.art === 'realistisch' ? 'haken' : 'achtung'} /><div>
              <b>{{ realistisch: 'Realistisch', ehrgeizig: 'Ehrgeizig', schnell: 'Zu schnell' }[e.art]}</b>
              <p>{e.art === 'realistisch' ? `Dafür brauchst du etwa ${e.wochen} Wochen${e.wochen < w.wochen ? ' und hast noch Reserve' : ''}.` : `Realistisch sind dafür etwa ${e.wochen} Wochen${e.wochen <= WOCHEN[1] ? `, also bis ${tagKurz(plusTage(naechster, e.wochen * 7 - 1))}` : ''}.`}</p>
              {e.art !== 'realistisch' && realistisch && e.wochen <= WOCHEN[1] && <button onClick={() => { if (z) { setzeZielart(z.art); setzeZielwert(z.wert); } setze({ wochen: realistisch }); }}>Auf {e.wochen} Wochen stellen</button>}
            </div></div>
          ))}
          {z?.art === 'gewicht' && <p className="leise klein mitte absatz">{z.wert < z.start ? 'Abnehmen entscheidet vor allem das Essen. Das Training sorgt dafür, dass du Fett verlierst und nicht Muskeln.' : 'Zunehmen gelingt nur mit etwas mehr Essen. Das Training lenkt es in Muskeln.'}</p>}
        </>
      );
    }
    if (!entwurf) return null;
    const r = { uebungen, wunsch: w, profil };
    return (
      <>
        <p className="einzug leise">{w.wochen} Wochen {HAUPTZIELE[w.haupt].name}. {w.selbst ? 'Füll jede Einheit mit deinen Übungen.' : 'Tipp eine Einheit an, um Übungen, Sätze oder den Tag zu ändern.'}</p>
        {(!w.selbst || bereit) && <Muskelbilanz woche={entwurf.woche} r={r} />}
        <Wocheneditor {...r} woche={entwurf.woche} setze={(woche) => setzeEntwurf({ aus: schluessel, woche })} />
        {!w.selbst && (
          <section className="karte warum"><h2>Warum dieser Plan</h2><ul>{gruende(w, profil, entwurf.woche, uebungen).map((g) => <li key={g}><Symbol name="haken" /><span>{g}</span></li>)}</ul></section>
        )}
        {leer.length > 0 && <p className="leise klein mitte absatz">Noch leer: {leer.map((v) => v.titel).join(', ')}.</p>}
      </>
    );
  };

  const ende = letzter && planEnde(letzter), laeuft = !!ende && ende >= heute, danach = ende && plusTage(ende, 1) > naechster ? plusTage(ende, 1) : undefined;
  const uebernimm = (montag: string) => {
    if (!w || !entwurf) return;
    setzeArbeitet(true);
    setzeFehler(false);
    void uebernimmPlan(db, { wunsch: w, woche: entwurf.woche, montag, heute, profil, tempo: grundtempo(laeufe, heute, profil.angaben.ausgangslauf) }).then(schliesse, () => { setzeFehler(true); setzeArbeitet(false); });
  };
  const gesperrt = etappe === 'ziel' ? !ziel0 : etappe === 'zeit' ? !tageOk : etappe === 'termin' ? !!w?.ziel && 'text' in schaetzeEin(w.ziel, w.wochen, w, profil) : etappe === 'plan' ? !bereit : false;
  return (
    <Vollbild titel={TITEL[etappe]} schritt={nr + 1} anzahl={etappen.length} zurueck={nr ? () => setzeNr(nr - 1) : undefined} schliesse={() => (nr ? setzeFrage('abbruch') : schliesse())}
      fuss={<button className="knopf" disabled={gesperrt} onClick={etappe === 'plan' ? () => setzeFrage('start') : weiter}>{etappe === 'plan' ? 'Plan starten' : etappe === 'termin' ? (w?.selbst ? 'Einheiten füllen' : 'Plan ansehen') : 'Weiter'}</button>}>
      {inhalt()}
      {frage === 'abbruch' && (
        <Blatt titel="Ohne Plan schließen?" schliesse={() => setzeFrage(undefined)}>
          <p className="leise">Deine Antworten gehen verloren. Das Profil bleibt gespeichert{laeuft ? ' und dein jetziger Plan läuft weiter' : ''}.</p>
          <button className="knopf" onClick={() => setzeFrage(undefined)}>Weitermachen</button><button className="knopf zweit" onClick={schliesse}>Schließen</button>
        </Blatt>
      )}
      {frage === 'start' && (
        <Blatt titel="Wann geht es los?" schliesse={() => setzeFrage(undefined)}>
          {danach ? (
            <>
              <button className="knopf" disabled={arbeitet} onClick={() => uebernimm(danach)}>Nach dem jetzigen, ab {tagKurz(danach)}</button>
              <button className="knopf zweit" disabled={arbeitet} onClick={() => uebernimm(naechster)}>Jetzigen ersetzen, ab {tagKurz(naechster)}</button>
              <p className="leise klein absatzklein">Beim Ersetzen entfallen geplante Einheiten ab {tagKurz(naechster)}. Alles, was du trainiert hast, bleibt.</p>
            </>
          ) : (
            <>
              {!laeuft && <button className="knopf" disabled={arbeitet} onClick={() => uebernimm(montagVon(heute))}>Diese Woche</button>}
              <button className={`knopf${laeuft ? '' : ' zweit'}`} disabled={arbeitet} onClick={() => uebernimm(naechster)}>Ab Montag, {tagKurz(naechster)}</button>
            </>
          )}
          {fehler && <p className="meldung fehler" role="alert">Der Plan wurde nicht gespeichert. Tippe noch einmal.</p>}
        </Blatt>
      )}
    </Vollbild>
  );
}
