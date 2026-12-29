export type Bereich = 'heute' | 'plan' | 'uebungen' | 'analyse' | 'mehr';
export type Koerperbereich = 'beine' | 'ruecken' | 'laufen';
export const KOERPERBEREICHE: Record<Koerperbereich, string> = { beine: 'Beine', ruecken: 'Rücken', laufen: 'Laufen' };
