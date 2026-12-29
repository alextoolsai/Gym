import Dexie, { type Table } from 'dexie';
import type {
  Einstellung, EinstellungsWerte, Lauf, Messwert, Plan, Planeinheit, Satz, Uebung, Workout, Ziel,
} from './typen';

/**
 * Tabellen und Suchschlüssel der Version 1.
 * NIE ändern, sobald die App benutzt wird. Für Änderungen eine neue Version
 * anhängen: this.version(2).stores({...}).upgrade(tx => ...). So bleiben
 * vorhandene Trainingsdaten erhalten. db.test.ts wacht darüber.
 */
export const SCHEMA_V1 = {
  uebungen: 'id, name, art, *muskelgruppen',
  ziele: 'id, rang',
  plaene: 'id, startdatum',
  planeinheiten: 'id, planId, [planId+woche]',
  workouts: 'id, datum, status, planeinheitId',
  saetze: 'id, workoutId, uebungId, [workoutId+uebungId]',
  laeufe: 'id, datum, typ',
  messwerte: 'id, datum, art',
  einstellungen: 'id',
} as const;

export const SCHEMA_VERSION = 1;
export type TabellenName = keyof typeof SCHEMA_V1;
export const TABELLEN = Object.keys(SCHEMA_V1) as TabellenName[];

export class GymDatenbank extends Dexie {
  uebungen!: Table<Uebung, string>;
  ziele!: Table<Ziel, string>;
  plaene!: Table<Plan, string>;
  planeinheiten!: Table<Planeinheit, string>;
  workouts!: Table<Workout, string>;
  saetze!: Table<Satz, string>;
  laeufe!: Table<Lauf, string>;
  messwerte!: Table<Messwert, string>;
  einstellungen!: Table<Einstellung, string>;

  constructor(name = 'gym-app') {
    super(name);
    this.version(SCHEMA_VERSION).stores(SCHEMA_V1);
  }
}

export const db = new GymDatenbank();

export const VORGABEN = { stangeKg: 20, kurzhantelSchrittKg: 2, scheibe25: false, unterwegs: false };

export async function leseEinstellung<K extends keyof EinstellungsWerte>(
  datenbank: GymDatenbank, id: K,
): Promise<EinstellungsWerte[K] | undefined> {
  return (await datenbank.einstellungen.get(id))?.wert as EinstellungsWerte[K] | undefined;
}

export async function setzeEinstellung<K extends keyof EinstellungsWerte>(
  datenbank: GymDatenbank, id: K, wert: EinstellungsWerte[K],
): Promise<void> {
  await datenbank.einstellungen.put({ id, wert });
}

/** Ältester Trainingseintrag, für die Erinnerung an die Sicherung. */
export async function ersterEintrag(datenbank: GymDatenbank): Promise<string | undefined> {
  const [w, l, m] = await Promise.all([
    datenbank.workouts.orderBy('datum').first(),
    datenbank.laeufe.orderBy('datum').first(),
    datenbank.messwerte.orderBy('datum').first(),
  ]);
  return [w?.datum, l?.datum, m?.datum].filter((d): d is string => !!d).sort()[0];
}
