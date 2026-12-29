import { prozentText } from '../bausteine/Diagramme';
import type { Bereichsurteil } from '../regeln/analyse';
import { SCHWELLEN } from '../regeln/schwellen';

const NOETIG = SCHWELLEN.einheitenJeVergleich * 2;
export function urteilstitel(b: Bereichsurteil): string {
  return b.trend ? { besser: 'Du wirst stärker', stabil: 'Deine Kraft ist stabil', schlechter: 'Deine Kraft lässt nach' }[b.trend.urteil] : 'Noch kein Urteil';
}
export function begruendung(b: Bereichsurteil, ganz = false): string {
  if (b.trend) {
    const t = b.treiber;
    return `Im Schnitt ${prozentText(b.trend.prozent)}.${t ? ` ${b.trend.urteil === 'besser' ? 'Größter Zuwachs' : 'Größter Rückgang'}: ${t.name}, ${prozentText(t.prozent)}.` : ''}`;
  }
  if (!b.einheiten) return `Ein Urteil gibt es ab ${NOETIG} Einheiten einer Übung${ganz ? ` bei mindestens ${SCHWELLEN.uebungenFuerGesamturteil} Übungen` : ''}.`;
  if (ganz && b.mitTrend) return `${b.mitTrend} von ${SCHWELLEN.uebungenFuerGesamturteil} nötigen Übungen haben schon einen Trend.`;
  return b.einheiten < NOETIG ? `Bisher ${b.einheiten} von ${NOETIG} Einheiten bei deiner häufigsten Übung.` : 'Die letzten Einheiten liegen zu lange zurück oder lassen sich nicht vergleichen.';
}
