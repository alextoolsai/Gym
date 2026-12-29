import { TEILBEREICHE } from '../daten/uebungen';
import type { EinstellungsWerte, Satz, Uebung, UebungsVorgabe } from '../db/typen';
import type { Lage, Sitzung } from './analyse';
import { tageZwischen } from './datum';
import { gewichtsliste, naechsterIndex, naechsteStufe } from './gewichte';
import { zeitSchritt } from './planung';
import { SCHWELLEN } from './schwellen';
import { zahl, zeitText } from './text';
import { bereichText, satzText } from './training';
import { istKraft } from './uebungen';

type Geraet = Pick<EinstellungsWerte, 'stangeKg' | 'kurzhantelSchrittKg'>;
type Stufen = { liste: number[] } | { stangeKg: number };
export interface Zielsatz { gewichtKg?: number; menge: number }
export interface Empfehlung {
  art: 'steigern' | 'halten' | 'senken' | 'pause' | 'leicht';
  /** Vorschlag je Satz. `menge` ist das Ziel, nicht der vorausgefüllte Wert. */
  saetze: Zielsatz[];
  /** Eine Zeile für den Kopf des Workouts. */
  kurz: (satz: number) => string;
  grund: string;
}

export const stufenVon = (u: Uebung, g: Geraet): Stufen => (u.geraetetyp === 'langhantel' ? { stangeKg: g.stangeKg }
  : { liste: gewichtsliste(u.geraetetyp, u.geraetetyp === 'kurzhantel' ? g.kurzhantelSchrittKg : (u.abstufungKg ?? 5)) });

/** Gewicht, das es am Gerät gibt und das möglichst nah am Ziel liegt, mindestens aber eine Stufe entfernt. */
function stelle(jetzt: number, ziel: number, s: Stufen): number {
  const richtung = ziel > jetzt ? 1 : -1;
  const nah = 'liste' in s ? s.liste[naechsterIndex(s.liste, ziel)]! : s.stangeKg + 2.5 * Math.max(0, Math.round((ziel - s.stangeKg) / 2.5));
  return (nah - jetzt) * richtung > 0.001 ? nah : naechsteStufe(jetzt, richtung, s);
}
const istBein = (u: Uebung) => (TEILBEREICHE.beine.muskeln as readonly string[]).includes(u.muskelgruppen[0]!);
const mengeVon = (s: Satz) => s.sekunden ?? s.wiederholungen ?? 0;
const schwerster = (x: Sitzung, u: Uebung) => { const kg = x.saetze.map((s) => s.gewichtKg ?? 0); return u.hilfsgewicht ? -Math.min(...kg) : Math.max(...kg); };

/**
 * Was ist heute dran? Feste Regeln aus dem Konzept, in dieser Reihenfolge:
 * lange Pause, leichtere Woche, oberes Ende erreicht, zweimal verfehlt, sonst gleiches Gewicht und eine Wiederholung mehr.
 * `verlauf` enthält nur frühere Einheiten dieser Übung, älteste zuerst.
 */
export function empfehle({ u, vorgabe, verlauf, heute, leichter, geraet }: {
  u: Uebung; vorgabe: UebungsVorgabe; verlauf: Sitzung[]; heute: string; leichter: boolean; geraet: Geraet;
}): Empfehlung | undefined {
  const letzte = verlauf.at(-1);
  if (!letzte || !istKraft(u)) return undefined;
  // Leichtere Wochen und Unterwegs sind kein Maßstab, außer es gibt nichts anderes.
  const volle = verlauf.filter((x) => x.zaehlt), massgeblich = volle.length ? volle : verlauf;
  const basis = massgeblich.at(-1)!, davor = massgeblich.at(-2);
  const zeit = u.messart === 'sekunden', mitGewicht = u.messart === 'gewicht', stufen = stufenVon(u, geraet);
  const { von, bis } = vorgabe, R = SCHWELLEN.steigerung;
  const alt = Array.from({ length: Math.max(vorgabe.saetze, 1) }, (_, i) => basis.saetze[i] ?? basis.saetze.at(-1)!);
  const einheit = zeit ? '' : ' Wdh.', bereich = `Ziel ${bereichText(vorgabe, zeit)}${einheit}`;
  const eins = (n: number) => `Ziel ${zeit ? zeitText(n) : `${n} Wdh.`}`;
  const mitKg = (f: (kg: number) => number): Zielsatz[] => alt.map((s) => ({ ...(s.gewichtKg === undefined ? {} : { gewichtKg: f(s.gewichtKg) }), menge: von }));
  const leichterUm = (anteil: number) => mitKg((kg) => stelle(kg, kg * (u.hilfsgewicht ? 1 + anteil : 1 - anteil), stufen));
  const abstand = (z: Zielsatz[]) => Math.abs((z[0]!.gewichtKg ?? 0) - (alt[0]!.gewichtKg ?? 0));

  const tage = tageZwischen(letzte.datum, heute);
  if (tage > R.pauseTage) {
    const grund = `Du hast die Übung ${tage} Tage nicht gemacht. ${mitGewicht ? `Steig mit etwa ${R.pauseProzent} % weniger ein.` : 'Steig am unteren Ende ein.'}`;
    return { art: 'pause', saetze: leichterUm(R.pauseProzent / 100), kurz: () => `leichter nach der Pause, ${bereich}`, grund };
  }
  const gleich = alt.map((s) => ({ ...(s.gewichtKg === undefined ? {} : { gewichtKg: s.gewichtKg }), menge: Math.min(Math.max(mengeVon(s), von), Math.max(bis, von)) }));
  if (leichter) return { art: 'leicht', saetze: gleich, kurz: (n) => `leichtere Woche, zuletzt ${satzText(alt[n] ?? alt.at(-1)!, u)}`, grund: 'Leichtere Woche: gleiches Gewicht, weniger Sätze. Heute steigerst du nichts.' };

  if (basis.saetze.length >= vorgabe.saetze && basis.saetze.every((s) => mengeVon(s) >= bis)) {
    const oben = `Beim letzten Mal hast du in allen Sätzen ${zeit ? zeitText(bis) : `${bis} Wiederholungen`} oder mehr geschafft.`;
    if (!mitGewicht) {
      const mehr = alt.map((s) => ({ menge: mengeVon(s) + (zeit ? zeitSchritt(mengeVon(s), 1) : 1) }));
      return { art: 'steigern', saetze: mehr, kurz: (n) => `zuletzt ${satzText(alt[n] ?? alt.at(-1)!, u)}, ${eins((mehr[n] ?? mehr.at(-1)!).menge)}`, grund: `${oben} Leg etwas drauf oder tausch gegen eine schwerere Variante.` };
    }
    const plus = istBein(u) && u.geraetetyp !== 'kurzhantel' && (alt[0]!.gewichtKg ?? 0) >= R.beineAbKg ? R.beineKg : R.schrittKg;
    const saetze = mitKg((kg) => (u.geraetetyp === 'kurzhantel' ? naechsteStufe(kg, 1, stufen) : stelle(kg, kg + (u.hilfsgewicht ? -plus : plus), stufen))), kg = abstand(saetze);
    if (kg > 0) {
      const wort = u.hilfsgewicht ? 'weniger Hilfe' : 'mehr';
      return { art: 'steigern', saetze, kurz: () => `${zahl(kg)} kg ${wort}, ${bereich}`, grund: `${oben} Deshalb heute ${zahl(kg)} kg ${wort}${u.geraetetyp === 'kurzhantel' ? ' pro Hantel' : ''}.` };
    }
  }
  const verfehlt = (x: Sitzung) => x.saetze.filter((s) => mengeVon(s) < von).length >= x.saetze.length / 2;
  // Wurde das Gewicht dazwischen schon gesenkt, beginnt die Zählung neu.
  if (mitGewicht && davor && verfehlt(basis) && verfehlt(davor) && schwerster(basis, u) >= schwerster(davor, u)) {
    const saetze = leichterUm(R.senkenProzent / 100), kg = abstand(saetze);
    if (kg > 0) {
      const wort = u.hilfsgewicht ? 'mehr Hilfe' : 'weniger';
      return { art: 'senken', saetze, kurz: () => `${zahl(kg)} kg ${wort}, ${bereich}`, grund: `Zweimal in Folge lagst du unter ${von} Wiederholungen. Mit ${zahl(kg)} kg ${wort} kommst du wieder in den Bereich.` };
    }
  }
  const ziel = gleich.map((z, i) => ({ ...z, menge: Math.max(von, Math.min(bis, mengeVon(alt[i]!) + (zeit ? zeitSchritt(mengeVon(alt[i]!), 1) : 1))) }));
  return {
    art: 'halten', saetze: ziel, kurz: (n) => `zuletzt ${satzText(alt[n] ?? alt.at(-1)!, u)}, ${eins((ziel[n] ?? ziel.at(-1)!).menge)}`,
    grund: `${mitGewicht ? 'Gleiches Gewicht. ' : ''}Versuch je Satz ${zeit ? 'ein paar Sekunden' : 'eine Wiederholung'} mehr als beim letzten Mal. Mehr ${mitGewicht ? 'Gewicht' : 'davon'} gibt es, sobald alle Sätze ${zeit ? zeitText(bis) : bis} erreichen.`,
  };
}

/** Vorausgefüllt wird das empfohlene Gewicht, aber nie eine Leistung, die du noch nicht gebracht hast. */
export const vorausgefuellt = (e: Empfehlung, letztes: Satz[]): Satz[] => e.saetze.map((z, i) => {
  const s = letztes[i] ?? letztes.at(-1), frueher = s ? mengeVon(s) : z.menge;
  const menge = e.art === 'halten' || e.art === 'leicht' || z.gewichtKg === undefined ? Math.min(z.menge, frueher || z.menge) : z.menge;
  return { id: '', workoutId: '', uebungId: '', nummer: i + 1, gespeichertAm: '', ...(z.gewichtKg === undefined ? {} : { gewichtKg: z.gewichtKg }), ...(s?.sekunden !== undefined ? { sekunden: menge } : { wiederholungen: menge }) };
});

/** Reaktion auf den Trend einer Übung, laut Tabelle im Konzept. */
export function rat(lage: Lage, liste: Sitzung[]): string | undefined {
  if (!lage.trend) return undefined;
  if (lage.trend.urteil === 'besser') return 'Mach genau so weiter.';
  if (lage.trend.urteil === 'schlechter') return `Geh mit dem Gewicht um ${SCHWELLEN.steigerung.pauseProzent} % zurück oder leg eine leichtere Woche ein. Achte auf Schlaf und Pausen.`;
  const z = liste.filter((x) => x.zaehlt).slice(-2 * SCHWELLEN.einheitenJeVergleich);
  return tageZwischen(z[0]!.datum, z.at(-1)!.datum) >= SCHWELLEN.stabilTage ? 'Seit mindestens 4 Wochen kaum Bewegung. Nimm einen Satz dazu oder tausch gegen eine Variante. Beides geht im Plan unter „Anpassen“.' : 'Noch kein Grund, etwas zu ändern.';
}
