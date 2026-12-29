import type { LaufVorgabe, Planeinheit, Satz, Uebung, UebungsVorgabe } from '../db/typen';
import { montagVon, plusTage, tagName } from './datum';
import { schwereBeine } from './planung';
import { dauer, zahl, zeitText } from './text';

/* ---------- Welche Einheit ist dran? ---------- */
export interface Vorschlag {
  art: 'heute' | 'nachholen' | 'optional' | 'naechste' | 'ende';
  einheit?: Planeinheit;
  grund: string;
}

export function schlageVor({ einheiten, erledigt, heute, heuteTrainiert }: {
  einheiten: Planeinheit[]; erledigt: ReadonlySet<string>; heute: string; heuteTrainiert: boolean;
}): Vorschlag {
  const offen = einheiten.filter((e) => !erledigt.has(e.id) && !e.ausfall).sort((a, b) => a.datum.localeCompare(b.datum));
  const am = (tag: string) => offen.filter((e) => e.datum === tag);

  const geplant = am(heute).find((e) => !e.optional);
  if (geplant) return { art: 'heute', einheit: geplant, grund: 'Heute im Plan.' };

  if (!heuteTrainiert) {
    const morgenLauf = am(plusTage(heute, 1)).some((e) => e.lauf);
    const verpasst = offen.find((e) => !e.optional && e.datum >= montagVon(heute) && e.datum < heute
      // Schwere Beine nie am Tag vor einem Lauf, das schont die Knie.
      && !(schwereBeine(e) && morgenLauf));
    if (verpasst) return { art: 'nachholen', einheit: verpasst, grund: `Stand am ${tagName(verpasst.datum)} im Plan und ist noch offen.` };
    const zusatz = am(heute)[0];
    if (zusatz) return { art: 'optional', einheit: zusatz, grund: 'Heute frei. Diese Einheit ist ein Zusatz, wenn du Lust hast.' };
  }
  const naechste = offen.find((e) => e.datum > heute && !e.optional);
  if (!naechste) return { art: 'ende', grund: 'Dein Plan ist zu Ende.' };
  const wann = naechste.datum === plusTage(heute, 1) ? 'morgen' : `am ${tagName(naechste.datum)}`;
  return { art: 'naechste', einheit: naechste, grund: `${heuteTrainiert ? 'Für heute erledigt.' : 'Heute ist frei.'} Als Nächstes ${wann}.` };
}

/* ---------- Was ist beim nächsten Satz vorausgefüllt? ---------- */
export interface Werte { gewichtKg?: number; menge: number }
const mengeVon = (s: Satz) => s.sekunden ?? s.wiederholungen ?? 0;

/**
 * Erst gilt der gleiche Satz vom letzten Mal. Hast du heute schon ein anderes
 * Gewicht gewählt als damals, bleibt dein heutiges Gewicht stehen.
 */
export function fuelleVor({ vorgabe, heute, letztes, startKg }: {
  vorgabe: UebungsVorgabe; heute: Satz[]; letztes: Satz[]; startKg?: number;
}): Werte {
  const n = heute.length, damals = letztes[n] ?? letztes.at(-1), davor = heute.at(-1);
  const menge = damals ? mengeVon(damals) : davor ? mengeVon(davor) : vorgabe.von;
  let gewichtKg = damals?.gewichtKg ?? davor?.gewichtKg ?? startKg;
  if (davor?.gewichtKg !== undefined && davor.gewichtKg !== (letztes[n - 1] ?? letztes.at(-1))?.gewichtKg) gewichtKg = davor.gewichtKg;
  return gewichtKg === undefined ? { menge } : { gewichtKg, menge };
}

/* ---------- Texte ---------- */
export function satzText(s: Satz, u: Pick<Uebung, 'hilfsgewicht'> | undefined): string {
  const menge = s.sekunden !== undefined ? zeitText(s.sekunden) : `${s.wiederholungen ?? 0} Wdh.`;
  return s.gewichtKg === undefined ? menge : `${zahl(s.gewichtKg)} kg${u?.hilfsgewicht ? ' Hilfe' : ''} × ${s.wiederholungen ?? 0}`;
}
export function bereichText({ von, bis }: Pick<UebungsVorgabe, 'von' | 'bis'>, zeit: boolean): string {
  if (!zeit) return von === bis ? `${von}` : `${von}–${bis}`;
  if (von === bis) return zeitText(von);
  return bis < 120 ? `${von}–${bis} Sek.` : von >= 60 && von % 60 === 0 && bis % 60 === 0 ? `${von / 60}–${bis / 60} Min.` : `${zeitText(von)} bis ${zeitText(bis)}`;
}
export function vorgabeText(v: UebungsVorgabe, u: Uebung | undefined): string {
  return `${v.saetze} × ${bereichText(v, u?.messart === 'sekunden')}${u?.jeSeite ? ' je Seite' : ''}`;
}
export function laufText(l: LaufVorgabe): string {
  const strecke = l.anzahl && l.anzahl > 1 ? `${l.anzahl} × ${zahl(l.km / l.anzahl)} km` : `${zahl(l.km)} km`;
  if (!l.paceVon || !l.paceBis) return l.typ === 'test' ? `${strecke}, so schnell du kannst` : `${strecke}, so locker, dass du reden kannst`;
  return `${strecke} in ${l.paceVon === l.paceBis ? dauer(l.paceVon) : `${dauer(l.paceVon)}–${dauer(l.paceBis)}`} Min./km`;
}
export function laufHinweis(l: LaufVorgabe): string | undefined {
  if (l.typ === 'locker') return 'So langsam, dass du dich unterhalten könntest. Tut etwas weh, hör auf und geh zurück.';
  if (l.typ === 'lang') return undefined;
  const pause = l.anzahl && l.anzahl > 1 ? ', dazwischen 2–3 Minuten traben' : '';
  return l.km > 20 ? undefined : `Vorher 2 km einlaufen, danach 1 km auslaufen${pause}.`;
}
/** Grobe Dauer einer Krafteinheit in Minuten, auf 5 gerundet. */
export function geschaetzteMinuten(uebungen: UebungsVorgabe[], alle: ReadonlyMap<string, Uebung>): number {
  const sek = uebungen.reduce((a, v) => {
    const u = alle.get(v.uebungId);
    return a + 90 + v.saetze * ((v.pauseSek ?? u?.pauseSek ?? 90) + (u?.messart === 'sekunden' ? ((v.von + v.bis) / 2) * (u.jeSeite ? 2 : 1) : u?.jeSeite ? 80 : 45));
  }, 0);
  return Math.max(5, Math.round(sek / 300) * 5);
}
