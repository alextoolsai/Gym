import { istKraft } from '../regeln/uebungen';
import type { AnalyseDaten } from '../bausteine/analyse';
import { useEinstellungen } from '../bausteine/daten';
import { Balken, Marke, prozentText, Skala, Wochensaeulen } from '../bausteine/Diagramme';
import { Symbol } from '../bausteine/Symbol';
import { AUSGANGSLAUF, LAUFNAME, LAUFPLAN } from '../daten/plan';
import type { Lauf } from '../db/typen';
import { letzteWochen } from '../regeln/analyse';
import { besteVo2, bewegung, laufUrteil, riegel, vo2Einstufung, VO2_STUFEN, vo2max } from '../regeln/ausdauer';
import { letzterTest } from '../regeln/planer';
import { plusTage, tagKurz } from '../regeln/datum';
import { SCHWELLEN } from '../regeln/schwellen';
import { dauer, zahl } from '../regeln/text';

const LOCKER_AB = LAUFPLAN[0]!.paceVon!;
export const laufTitel = (u: ReturnType<typeof laufUrteil>, anzahl: number) =>
  u ? { besser: 'Du läufst schneller', stabil: 'Dein Lauftempo ist stabil', schlechter: 'Dein Lauftempo lässt nach' }[u.urteil] : anzahl ? 'Du gewöhnst dich ans Laufen' : 'Ausdauer: noch kein Lauf';

export function Ausdauer({ daten, heute, oeffneLauf }: { daten: AnalyseDaten; heute: string; oeffneLauf: (l: Lauf) => void }) {
  const e = useEinstellungen();
  if (!e) return null;
  const { laeufe, workouts } = daten, u = laufUrteil(laeufe, heute), letzter = laeufe.at(-1), aktuell = besteVo2(laeufe, heute);
  const vo2 = aktuell?.wert ?? vo2max(AUSGANGSLAUF.km, AUSGANGSLAUF.sek);
  const alter = e.geburtsjahr ? Number(heute.slice(0, 4)) - e.geburtsjahr : undefined;
  const einstufung = alter !== undefined && e.geschlecht ? vo2Einstufung(vo2, alter, e.geschlecht) : undefined;
  // Ein Workout nur auf dem Fahrrad ist kein Krafttag.
  const mitKraft = new Set([...daten.sitzungen].flatMap(([id, l]) => { const u = daten.uebungen.get(id); return u && istKraft(u) ? l.map((x) => x.workoutId) : []; }));
  const geraete = [...daten.sitzungen].flatMap(([id, l]) => (daten.uebungen.get(id)?.art === 'ausdauer' ? l.map((x) => ({ datum: x.datum, sek: x.saetze.reduce((a, s) => a + (s.sekunden ?? 0), 0) })) : []));
  const b = bewegung(laeufe, workouts.filter((w) => mitKraft.has(w.id)), heute, geraete);
  const km = letzteWochen(heute, 8).map((mo) => laeufe.filter((l) => l.datum >= mo && l.datum <= plusTage(mo, 6)).reduce((a, l) => a + l.distanzKm, 0));
  const test = letzterTest(laeufe, heute), basis = test ? { km: test.distanzKm, sek: test.dauerSek } : AUSGANGSLAUF;
  const locker = letzter && (letzter.typ === 'locker' || letzter.typ === 'lang');
  return (
    <>
      <h1 className="titel mitte">{laufTitel(u, laeufe.length)}</h1>
      {u && <p className="mitte unterzeile"><Marke urteil={u.urteil} text={`${prozentText(u.prozent)} Tempo, verglichen mit deinem vorigen Lauf dieser Art (${LAUFNAME[u.typ]})`} /></p>}
      <section className="karte">
        <h2>Laufen</h2>
        {letzter ? (
          <>
            <Wochensaeulen werte={km} name="Kilometer" text={(n) => `${zahl(n, 1)} km`} />
            <p className="leise klein">Kilometer je Woche, letzte 8 Wochen. Diese Woche {zahl(km.at(-1)!, 1)} km.</p>
            <h3>Letzter Lauf: {zahl(letzter.distanzKm)} km in {dauer(letzter.dauerSek)}</h3>
            <p className="leise">{dauer(letzter.paceSekProKm)} Min./km. {locker
              ? letzter.paceSekProKm < LOCKER_AB ? `Das war zu schnell für einen lockeren Lauf. Für Knie und Sehnen lieber ${dauer(LOCKER_AB)} oder langsamer.` : 'Genau richtig: locker genug, damit sich Knie und Sehnen gewöhnen.'
              : u ? '' : 'Ein Urteil kommt mit dem nächsten Lauf dieser Art.'}</p>
            <ul className="uebungsliste">{laeufe.slice(-5).reverse().map((l) => (
              <li key={l.id}><button className="eintrag" onClick={() => oeffneLauf(l)}><span><b>{LAUFNAME[l.typ]}</b><span className="leise">{tagKurz(l.datum)}, {zahl(l.distanzKm)} km in {dauer(l.dauerSek)}</span></span><Symbol name="vor" /></button></li>
            ))}</ul>
          </>
        ) : <p className="leise">Nach deinem ersten Lauf siehst du hier Strecke, Zeit und ob das Tempo zu deinem Ziel passt.</p>}
      </section>
      <section className="karte">
        <h2>Mögliche Zeiten</h2>
        <dl className="liste">{([[5, '5 km'], [10, '10 km'], [21.0975, 'Halbmarathon']] as const).map(([strecke, name]) => <div key={name}><dt>{name}</dt><dd>rund {dauer(Math.round(riegel(basis.sek, basis.km, strecke) / 10) * 10)}</dd></div>)}</dl>
        <p className="leise klein">{test ? `Umgerechnet aus deinem Testlauf vom ${tagKurz(test.datum)}, ${zahl(test.distanzKm)} km in ${dauer(test.dauerSek)}.` : `Umgerechnet aus deinem Halbmarathon in ${dauer(AUSGANGSLAUF.sek)}, das ist kein aktueller Stand. Ein Testlauf ersetzt ihn.`} Gilt nur, wenn du für die Strecke auch trainiert hast.</p>
      </section>
      <section className="karte">
        <h2>Geschätzte VO₂max</h2>
        <p className="quote">{zahl(vo2, 0)}<small>ml/kg/min</small></p>
        <p>{einstufung ? `${VO2_STUFEN[einstufung.stufe]![0]!.toUpperCase()}${VO2_STUFEN[einstufung.stufe]!.slice(1)} für dein Alter` : alter !== undefined && e.geschlecht ? 'Für dein Alter gibt es keine Vergleichstabelle.' : 'Für die Einordnung fehlen Geburtsjahr und „Vergleich mit“. Beides trägst du unter „Gesamt“ bei den Körperwerten ein.'}</p>
        {einstufung && <Skala grenzen={einstufung.grenzen} von={einstufung.grenzen[0]! - 12} bis={einstufung.grenzen[3]! + 8} wert={vo2} stufe={einstufung.stufe} />}
        <p className="leise klein">{aktuell ? `Aus deinem ${aktuell.lauf.typ === 'test' ? 'Testlauf' : 'Tempolauf'} vom ${tagKurz(aktuell.lauf.datum)}.${aktuell.lauf.typ === 'tempo' ? ' Eher zu niedrig, weil du dabei nicht alles gibst.' : ''}` : `Ausgangswert aus deinem Halbmarathon in ${dauer(AUSGANGSLAUF.sek)}, kein aktueller Stand.`} Grobe Schätzung aus Strecke und Zeit, keine Messung. Lockere Läufe zählen dafür nicht. Vergleichswerte: Cooper Institute.</p>
      </section>
      <section className="karte">
        <h2>Bewegung in 7 Tagen</h2>
        <Balken name="Ausdauer" wert={b.laufMinuten} ziel={SCHWELLEN.whoLaufMinuten} einheit="Min." />
        <Balken name="Krafttraining" wert={b.krafttage} ziel={SCHWELLEN.whoKrafttage} einheit={b.krafttage === 1 ? 'Tag' : 'Tage'} />
        <p className="leise klein">Die WHO empfiehlt pro Woche 75 Minuten anstrengende oder 150 Minuten mittlere Bewegung und an 2 Tagen Kraft. Ausdauergeräte im Workout zählen hier halb, weil sie meist weniger anstrengen. Radfahren und Gehen im Alltag kennt die App nicht. Lauf also nicht mehr als geplant: Deine Knie gehen vor.</p>
      </section>
    </>
  );
}
