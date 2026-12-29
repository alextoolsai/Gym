import type { Lauf, LaufTyp, Workout } from '../db/typen';
import { urteilAus, type Trend } from './analyse';
import { plusTage, tageZwischen } from './datum';
import { SCHWELLEN } from './schwellen';

/** VO₂max nach Daniels und Gilbert aus Strecke und Zeit eines voll gelaufenen Laufs. */
export function vo2max(km: number, sek: number): number {
  const min = sek / 60, v = (km * 1000) / min;
  const verbrauch = -4.6 + 0.182258 * v + 0.000104 * v * v;
  return verbrauch / (0.8 + 0.1894393 * Math.exp(-0.012778 * min) + 0.2989558 * Math.exp(-0.1932605 * min));
}

/** Cooper Institute, je Jahrzehnt ab 20: Grenzen für mittel, gut, sehr gut, herausragend. */
const COOPER: Record<'m' | 'w', number[][]> = {
  m: [[41.7, 45.4, 51.1, 55.4], [40.5, 44, 48.3, 54], [38.5, 42.4, 46.4, 52.5], [35.6, 39.2, 43.4, 48.9], [32.3, 35.5, 39.5, 45.7], [29.4, 32.3, 36.7, 42.1]],
  w: [[36.1, 39.5, 43.9, 49.6], [34.4, 37.8, 42.4, 47.4], [33, 36.3, 39.7, 45.3], [30.1, 33, 36.7, 41.1], [27.5, 30, 33, 37.8], [25.9, 28.1, 30.9, 36.7]],
};
export const VO2_STUFEN = ['niedrig', 'mittel', 'gut', 'sehr gut', 'herausragend'] as const;
export function vo2Einstufung(wert: number, alter: number, geschlecht: 'm' | 'w'): { stufe: number; grenzen: number[] } | undefined {
  const grenzen = alter < 20 ? undefined : COOPER[geschlecht][Math.floor(alter / 10) - 2];
  return grenzen && { stufe: grenzen.filter((g) => wert >= g).length, grenzen };
}

/** Beste aktuelle Schätzung. Nur Tests und Tempoläufe zählen, lockere Läufe sagen dazu nichts. */
export function besteVo2(laeufe: Lauf[], heute: string): { wert: number; lauf: Lauf } | undefined {
  return laeufe.filter((l) => (l.typ === 'test' || l.typ === 'tempo') && l.distanzKm >= SCHWELLEN.vo2AbKm && tageZwischen(l.datum, heute) <= SCHWELLEN.ausdauerGueltigTage)
    .map((lauf) => ({ lauf, wert: vo2max(lauf.distanzKm, lauf.dauerSek) })).sort((a, b) => b.wert - a.wert)[0];
}

/** Riegel: rechnet eine Zeit auf eine andere Strecke um. */
export const riegel = (sek: number, vonKm: number, aufKm: number) => sek * (aufKm / vonKm) ** 1.06;

/** Nur schnelle Läufe bekommen ein Urteil. Locker soll locker bleiben. */
export function laufUrteil(laeufe: Lauf[], heute: string): (Trend & { typ: LaufTyp }) | undefined {
  const nachDatum = [...laeufe].sort((a, b) => b.datum.localeCompare(a.datum));
  for (const typ of ['test', 'tempo', 'intervalle'] as const) {
    const [neu, ...frueher] = nachDatum.filter((l) => l.typ === typ);
    if (!neu || tageZwischen(neu.datum, heute) > SCHWELLEN.ausdauerGueltigTage) continue;
    const alt = frueher.find((l) => typ === 'test' || Math.abs(l.distanzKm / neu.distanzKm - 1) <= SCHWELLEN.laufStreckeAbweichung);
    if (!alt) continue;
    const vorher = typ === 'test' ? riegel(alt.dauerSek, alt.distanzKm, neu.distanzKm) / neu.distanzKm : alt.paceSekProKm;
    const prozent = (1 - neu.paceSekProKm / vorher) * 100;
    return { typ, prozent, urteil: urteilAus(prozent, SCHWELLEN.lauftrendProzent) };
  }
  return undefined;
}

/** Bewegung der letzten 7 Tage nach WHO. Laufen gilt als hohe Anstrengung, sehr langsames und Ausdauergeräte zählen halb. */
export function bewegung(laeufe: Lauf[], workouts: Workout[], heute: string, geraete: { datum: string; sek: number }[] = []): { laufMinuten: number; krafttage: number } {
  const ab = plusTage(heute, -6), drin = (d: string) => d >= ab && d <= heute;
  const sek = laeufe.filter((l) => drin(l.datum)).reduce((a, l) => a + l.dauerSek * (l.paceSekProKm >= SCHWELLEN.gehenAbSekProKm ? 0.5 : 1), 0);
  const ruhig = geraete.filter((g) => drin(g.datum)).reduce((a, g) => a + g.sek / 2, 0);
  return { laufMinuten: Math.round((sek + ruhig) / 60), krafttage: new Set(workouts.filter((w) => w.status === 'abgeschlossen' && drin(w.datum)).map((w) => w.datum)).size };
}
