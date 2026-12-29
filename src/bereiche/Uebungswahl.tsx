import { useUebungen } from '../bausteine/daten';
import { Uebungssuche } from '../bausteine/Uebungssuche';
import type { Uebung } from '../db/typen';
import { abschnittVon } from '../regeln/uebungen';

/** Auswahl zum Hinzufügen oder Tauschen. Beim Tauschen steht derselbe Muskelbereich oben. */
export function Uebungswahl({ statt, ohne, unterwegs, waehle }: { statt?: Uebung | undefined; ohne: string[]; unterwegs?: boolean; waehle: (u: Uebung) => void }) {
  const uebungen = useUebungen();
  if (!uebungen) return null;
  return <Uebungssuche uebungen={[...uebungen.values()].filter((u) => !ohne.includes(u.id))} waehle={waehle} symbol="plus" vorrang={statt && abschnittVon(statt)}
    start={{ ...(statt && !['ausdauer', 'dehnen', 'mobilitaet'].includes(statt.art) ? { muskel: statt.muskelgruppen[0]! } : {}), ...(unterwegs ? { geraet: 'Ohne Geräte' as const } : {}) }} />;
}
