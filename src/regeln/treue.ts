import type { AusfallGrund, Planeinheit } from '../db/typen';
import { SCHWELLEN } from './schwellen';

export const GRUENDE: Record<AusfallGrund, string> = {
  krank: 'Krank', verletzt: 'Verletzt', beruflich: 'Beruflich', zeit: 'Keine Zeit', lust: 'Keine Lust', sonstiges: 'Sonstiges',
};
/** Krank oder verletzt zu pausieren ist richtig und senkt die Quote nicht. */
export const entschuldigt = (g: AusfallGrund) => g === 'krank' || g === 'verletzt';

type Lage = { einheiten: Planeinheit[]; erledigt: ReadonlySet<string>; heute: string };
export type Status = 'erledigt' | 'verpasst' | 'entschuldigt' | 'ungeklaert' | 'offen';

export function statusVon(e: Planeinheit, erledigt: ReadonlySet<string>, heute: string): Status {
  if (erledigt.has(e.id)) return 'erledigt';
  if (e.ausfall) return e.datum > heute ? 'offen' : entschuldigt(e.ausfall.grund) ? 'entschuldigt' : 'verpasst';
  return e.datum < heute ? 'ungeklaert' : 'offen';
}

/** Verpasste Pflichteinheiten, für die noch ein Grund fehlt. */
export const ungeklaerte = ({ einheiten, erledigt, heute }: Lage) =>
  einheiten.filter((e) => !e.optional && statusVon(e, erledigt, heute) === 'ungeklaert').sort((a, b) => a.datum.localeCompare(b.datum));

export interface Treue {
  /** Fällige Pflichteinheiten in zeitlicher Reihenfolge. */
  verlauf: { einheit: Planeinheit; status: Exclude<Status, 'offen'> }[];
  erledigt: number;
  /** Erledigte und verpasste zusammen, ohne Krankheit und Verletzung. */
  gezaehlt: number;
  /** Erst ab genügend Einheiten, vorher undefined. */
  prozent?: number;
  wochenInFolge: number;
  gruende: { grund: AusfallGrund; anzahl: number }[];
}

export function treue({ einheiten, erledigt, heute }: Lage): Treue {
  const pflicht = einheiten.filter((e) => !e.optional).sort((a, b) => a.datum.localeCompare(b.datum))
    .map((einheit) => ({ einheit, status: statusVon(einheit, erledigt, heute) }));
  const verlauf = pflicht.filter((x): x is Treue['verlauf'][number] => x.status !== 'offen');
  const fertig = verlauf.filter((x) => x.status === 'erledigt').length;
  const gezaehlt = verlauf.filter((x) => x.status !== 'entschuldigt').length;

  const wochen = new Map<string, Status[]>();
  for (const x of pflicht) {
    const k = `${x.einheit.planId}/${x.einheit.woche}`;
    wochen.set(k, [...(wochen.get(k) ?? []), x.status]);
  }
  let wochenInFolge = 0;
  for (const w of [...wochen.values()].reverse()) {
    if (w.includes('verpasst') || w.includes('ungeklaert')) break;
    // Noch laufende und komplett entschuldigte Wochen zählen nicht, unterbrechen aber auch nichts.
    if (!w.includes('offen') && w.includes('erledigt')) wochenInFolge += 1;
  }

  const zaehler = new Map<AusfallGrund, number>();
  for (const { einheit, status } of verlauf) {
    if (einheit.ausfall && status !== 'erledigt') zaehler.set(einheit.ausfall.grund, (zaehler.get(einheit.ausfall.grund) ?? 0) + 1);
  }
  return {
    verlauf, erledigt: fertig, gezaehlt, wochenInFolge,
    ...(gezaehlt >= SCHWELLEN.einheitenFuerTreue ? { prozent: Math.round((fertig / gezaehlt) * 100) } : {}),
    gruende: [...zaehler].map(([grund, anzahl]) => ({ grund, anzahl })).sort((a, b) => b.anzahl - a.anzahl),
  };
}

/** Sagt vor dem Eintragen ehrlich, was der Ausfall mit der Quote macht. */
export function folgeText(lage: Lage, betroffen: Planeinheit[], grund: AusfallGrund): string {
  if (entschuldigt(grund)) return 'Erhol dich. Das zählt nicht gegen deine Trainingstreue, steht aber in der Statistik.';
  const ids = new Set(betroffen.filter((e) => !e.optional).map((e) => e.id));
  if (!ids.size) return 'Die Einheit ist freiwillig und zählt nicht zur Trainingstreue.';
  // Als wären die Ausfälle schon fällig, sonst sähe man bei künftigen keine Wirkung.
  const mit = (f: (e: Planeinheit) => Planeinheit) => treue({ ...lage, einheiten: lage.einheiten.map((e) => (ids.has(e.id) ? f(e) : e)) });
  const nachher = mit((e) => ({ ...e, datum: e.datum > lage.heute ? lage.heute : e.datum, ausfall: { grund, eingetragenAm: '' } }));
  const vorher = treue({ ...lage, einheiten: lage.einheiten.filter((e) => !ids.has(e.id)) });
  if (nachher.prozent === undefined) return `Zählt als verpasst: ${nachher.erledigt} von ${nachher.gezaehlt} Einheiten geschafft.`;
  return vorher.prozent !== undefined && vorher.prozent > nachher.prozent
    ? `Deine Trainingstreue sinkt damit von ${vorher.prozent} auf ${nachher.prozent} %.`
    : `Zählt als verpasst. Deine Trainingstreue liegt bei ${nachher.prozent} %.`;
}
