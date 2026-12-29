import { TEILBEREICHE, type Teilbereich } from '../daten/uebungen';
import type { Lauf, Planeinheit } from '../db/typen';

export type Bereich = 'heute' | 'plan' | 'uebungen' | 'analyse' | 'mehr';
export type Analysebereich = 'ganz' | Teilbereich | 'ausdauer';
export const ANALYSEBEREICHE: Record<Analysebereich, string> = {
  ganz: 'Gesamt', beine: TEILBEREICHE.beine.name, ruecken: TEILBEREICHE.ruecken.name, brust: TEILBEREICHE.brust.name, arme: TEILBEREICHE.arme.name, rumpf: TEILBEREICHE.rumpf.name, ausdauer: 'Ausdauer',
};

/** Was die Bereiche in der App auslösen können. */
export interface Aktionen {
  gehe: (b: Bereich) => void;
  /** Kraft: startet das Workout. Lauf: öffnet die Eingabe. */
  starte: (e: Planeinheit) => void;
  setzeFort: (workoutId: string) => void;
  zeigeEinheit: (id: string) => void;
  trageLaufEin: (v: { einheit?: Planeinheit; lauf?: Lauf; datum?: string }) => void;
  /** Einheit anpassen oder in der Woche ab `montag` eine eigene anlegen. */
  bearbeite: (v: { einheit?: Planeinheit; montag?: string }) => void;
  /** Öffnet den Planer. */
  erstellePlan: () => void;
  /** Ohne Einheit: Ausfall für einen Zeitraum. */
  trageAusfallEin: (einheit?: Planeinheit) => void;
}
