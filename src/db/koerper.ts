import type { GymDatenbank } from './db';

export type KoerperArt = 'gewicht' | 'bauch';
/** Ein Wert je Tag und Art. Ein zweiter Eintrag am selben Tag ersetzt den ersten. */
export async function speichereMesswert(db: GymDatenbank, art: KoerperArt, wert: number, datum: string): Promise<void> {
  await db.messwerte.put({ id: `${art}-${datum}`, art, wert, datum });
}
