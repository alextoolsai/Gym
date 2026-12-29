import type { AnalyseDaten } from '../bausteine/analyse';
import { useEinstellungen } from '../bausteine/daten';
import { Balken, Marke, prozentText, Skala, Wochensaeulen } from '../bausteine/Diagramme';
import { Symbol } from '../bausteine/Symbol';
import { LAUFNAME } from '../daten/plan';
import type { Lauf } from '../db/typen';
import { letzteWochen } from '../regeln/analyse';
import { besteVo2, laufUrteil, riegel, vo2Einstufung, VO2_STUFEN, vo2max } from '../regeln/ausdauer';
import { grundtempo, letzterTest } from '../regeln/planer';
import { plusTage, tagKurz } from '../regeln/datum';
import { SCHWELLEN } from '../regeln/schwellen';
import { dauer, zahl } from '../regeln/text';
import { bewegungVon } from './Zielstand';

export const laufTitel = (u: ReturnType<typeof laufUrteil>, anzahl: number) =>
  u ? { besser: 'Du läufst schneller', stabil: 'Dein Lauftempo ist stabil', schlechter: 'Dein Lauftempo lässt nach' }[u.urteil] : anzahl ? 'Du gewöhnst dich ans Laufen' : 'Ausdauer: noch kein Lauf';

export function Ausdauer({ daten, heute, oeffneLauf }: { daten: AnalyseDaten; heute: string; oeffneLauf: (l: Lauf) => void }) {
  const e = useEinstellungen();
  if (!e) return null;
  const { laeufe } = daten, frueher = e.ausgangslauf, u = laufUrteil(laeufe, heute), letzter = laeufe.at(-1), aktuell = besteVo2(laeufe, heute);
  const vo2 = aktuell?.wert ?? (frueher && vo2max(frueher.km, frueher.sek)), tempo = grundtempo(laeufe, heute, frueher), lockerAb = tempo && tempo + 35;
  const alter = e.geburtsjahr ? Number(heute.slice(0, 4)) - e.geburtsjahr : undefined;
  const einstufung = vo2 !== undefined && alter !== undefined && e.geschlecht ? vo2Einstufung(vo2, alter, e.geschlecht) : undefined;
  const b = bewegungVon(daten, heute);
  const km = letzteWochen(heute, 8).map((mo) => laeufe.filter((l) => l.datum >= mo && l.datum <= plusTage(mo, 6)).reduce((a, l) => a + l.distanzKm, 0));
  const test = letzterTest(laeufe, heute), basis = test ? { km: test.distanzKm, sek: test.dauerSek } : frueher;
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
              ? !lockerAb ? 'Ob das locker genug war, weißt du selbst: Du solltest dabei reden können.' : letzter.paceSekProKm < lockerAb ? `Das war zu schnell für einen lockeren Lauf. Für Knie und Sehnen lieber ${dauer(lockerAb)} oder langsamer.` : 'Genau richtig: locker genug, damit sich Knie und Sehnen gewöhnen.'
              : u ? '' : 'Ein Urteil kommt mit dem nächsten Lauf dieser Art.'}</p>
            <ul className="uebungsliste">{laeufe.slice(-5).reverse().map((l) => (
              <li key={l.id}><button className="eintrag" onClick={() => oeffneLauf(l)}><span><b>{LAUFNAME[l.typ]}</b><span className="leise">{tagKurz(l.datum)}, {zahl(l.distanzKm)} km in {dauer(l.dauerSek)}</span></span><Symbol name="vor" /></button></li>
            ))}</ul>
          </>
        ) : <p className="leise">Nach deinem ersten Lauf siehst du hier Strecke, Zeit und ob das Tempo zu deinem Ziel passt.</p>}
      </section>
      <section className="karte">
        <h2>Mögliche Zeiten</h2>
        {!basis ? <p className="leise">Lauf einmal mindestens {zahl(SCHWELLEN.vo2AbKm)} km so schnell du kannst und trag ihn als Testlauf ein. Dann rechnet die App deine Zeiten auf andere Strecken um.</p> : <><dl className="liste">{([[5, '5 km'], [10, '10 km'], [21.0975, 'Halbmarathon']] as const).map(([strecke, name]) => <div key={name}><dt>{name}</dt><dd>rund {dauer(Math.round(riegel(basis.sek, basis.km, strecke) / 10) * 10)}</dd></div>)}</dl>
        <p className="leise klein">{test ? `Umgerechnet aus deinem Testlauf vom ${tagKurz(test.datum)}, ${zahl(test.distanzKm)} km in ${dauer(test.dauerSek)}.` : `Umgerechnet aus deinem früheren Ergebnis, ${zahl(basis.km)} km in ${dauer(basis.sek)}. Das ist kein aktueller Stand. Ein Testlauf ersetzt ihn.`} Gilt nur, wenn du für die Strecke auch trainiert hast.</p></>}
      </section>
      <section className="karte">
        <h2>Geschätzte VO₂max</h2>
        {vo2 === undefined ? <p className="leise">Zeigt, wie gut dein Körper Sauerstoff nutzt. Sie entsteht aus einem Testlauf oder Tempolauf.</p> : <><p className="quote">{zahl(vo2, 0)}<small>ml/kg/min</small></p>
        <p>{einstufung ? `${VO2_STUFEN[einstufung.stufe]![0]!.toUpperCase()}${VO2_STUFEN[einstufung.stufe]!.slice(1)} für dein Alter` : alter !== undefined && e.geschlecht ? 'Für dein Alter gibt es keine Vergleichstabelle.' : 'Für die Einordnung fehlen Geburtsjahr und Geschlecht. Beides trägst du unter „Mehr“ in deinem Profil ein.'}</p>
        {einstufung && <Skala grenzen={einstufung.grenzen} von={einstufung.grenzen[0]! - 12} bis={einstufung.grenzen[3]! + 8} wert={vo2} stufe={einstufung.stufe} />}
        <p className="leise klein">{aktuell ? `Aus deinem ${aktuell.lauf.typ === 'test' ? 'Testlauf' : 'Tempolauf'} vom ${tagKurz(aktuell.lauf.datum)}.${aktuell.lauf.typ === 'tempo' ? ' Eher zu niedrig, weil du dabei nicht alles gibst.' : ''}` : `Ausgangswert aus deinem früheren Laufergebnis, kein aktueller Stand.`} Grobe Schätzung aus Strecke und Zeit, keine Messung. Lockere Läufe zählen dafür nicht. Vergleichswerte: Cooper Institute.</p></>}
      </section>
      <section className="karte">
        <h2>Bewegung in 7 Tagen</h2>
        <Balken name="Ausdauer" wert={b.laufMinuten} ziel={SCHWELLEN.whoLaufMinuten} einheit="Min." />
        <Balken name="Krafttraining" wert={b.krafttage} ziel={SCHWELLEN.whoKrafttage} einheit={b.krafttage === 1 ? 'Tag' : 'Tage'} />
        <p className="leise klein">Die WHO empfiehlt pro Woche 75 Minuten anstrengende oder 150 Minuten mittlere Bewegung und an 2 Tagen Kraft. Ausdauergeräte im Workout zählen hier halb, weil sie meist weniger anstrengen. Radfahren und Gehen im Alltag kennt die App nicht. Du musst dafür nicht mehr laufen als geplant.</p>
      </section>
    </>
  );
}
