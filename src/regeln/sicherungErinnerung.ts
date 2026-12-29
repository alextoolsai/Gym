import { SCHWELLEN } from './schwellen';

const TAG_MS = 86_400_000;

export interface SicherungLage {
  /** Zeitpunkt des ältesten Trainingseintrags, falls es einen gibt. */
  ersterEintrag?: string | undefined;
  letzteSicherung?: string | undefined;
  jetzt: Date;
}

export function tageSeit(zeitpunkt: string, jetzt: Date): number {
  return Math.max(0, Math.floor((jetzt.getTime() - new Date(zeitpunkt).getTime()) / TAG_MS));
}

/** Erinnert nur, wenn es Trainingsdaten gibt, die verloren gehen könnten. */
export function sicherungFaellig({ ersterEintrag, letzteSicherung, jetzt }: SicherungLage): boolean {
  if (!ersterEintrag) return false;
  return tageSeit(letzteSicherung ?? ersterEintrag, jetzt) >= SCHWELLEN.tageBisSicherungErinnerung;
}
