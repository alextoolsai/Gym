import type { Lauf, Planeinheit } from '../db/typen';

export type Bereich = 'heute' | 'plan' | 'uebungen' | 'analyse' | 'mehr';
export type Koerperbereich = 'beine' | 'ruecken' | 'laufen';
export const KOERPERBEREICHE: Record<Koerperbereich, string> = { beine: 'Beine', ruecken: 'Rücken', laufen: 'Laufen' };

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
  /** Ohne Einheit: Ausfall für einen Zeitraum. */
  trageAusfallEin: (einheit?: Planeinheit) => void;
}
