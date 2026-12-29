import { SCHEMA_VERSION, TABELLEN, type GymDatenbank, type TabellenName } from './db';

const FORMAT = 'gym-app-sicherung';
type Zeile = Record<string, unknown>;

export interface Sicherung {
  format: typeof FORMAT;
  schemaVersion: number;
  erstelltAm: string;
  daten: Record<TabellenName, Zeile[]>;
}

/** Fehler mit einem Text, der so in der App stehen darf. */
export class SicherungsFehler extends Error {}

/* ---------- Fotos: in der Datei als Text, in der Datenbank als Bild ---------- */
interface FotoText { fotoTyp: string; base64: string }
const istFotoText = (v: unknown): v is FotoText =>
  typeof v === 'object' && v !== null && typeof (v as FotoText).base64 === 'string' && typeof (v as FotoText).fotoTyp === 'string';

async function fotoZuText(foto: Blob): Promise<FotoText> {
  const bytes = new Uint8Array(await foto.arrayBuffer());
  let roh = '';
  for (let i = 0; i < bytes.length; i += 8192) roh += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return { fotoTyp: foto.type, base64: btoa(roh) };
}

function textZuFoto({ fotoTyp, base64 }: FotoText): Blob {
  try {
    return new Blob([Uint8Array.from(atob(base64), (z) => z.charCodeAt(0))], { type: fotoTyp });
  } catch {
    throw new SicherungsFehler('Ein Foto in der Sicherung ist beschädigt. Deine Daten sind unverändert.');
  }
}

/* ---------- Pflichtfelder je Tabelle ---------- */
const text = (v: unknown) => typeof v === 'string' && v.length > 0;
const zahl = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
const janein = (v: unknown) => typeof v === 'boolean';
const liste = Array.isArray;
const datum = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

const PFLICHT: Record<TabellenName, Record<string, (v: unknown) => boolean>> = {
  uebungen: { name: text, art: text, muskelgruppen: liste, equipment: liste, messart: text, geraetetyp: text },
  ziele: { art: text, bezeichnung: text, rang: text },
  plaene: { zielIds: liste, startdatum: datum, laufzeitWochen: zahl, krafttage: liste, lauftage: liste, leichtereWochen: liste },
  planeinheiten: { planId: text, woche: zahl, tag: zahl, typ: text, titel: text, uebungen: liste, datum },
  workouts: { datum, begonnenAm: text, status: text, unterwegs: janein, leichtereWoche: janein, titel: text, uebungen: liste, position: zahl },
  saetze: { workoutId: text, uebungId: text, nummer: zahl },
  laeufe: { datum, typ: text, distanzKm: zahl, dauerSek: zahl, paceSekProKm: zahl, test: janein },
  messwerte: { datum, art: text },
  einstellungen: { wert: (v) => text(v) || zahl(v) || janein(v) || (typeof v === 'object' && v !== null) },
};

/* ---------- Erstellen, Lesen, Einspielen ---------- */
export async function erstelleSicherung(db: GymDatenbank, jetzt: Date): Promise<Sicherung> {
  const daten = {} as Record<TabellenName, Zeile[]>;
  await db.transaction('r', db.tables, async () => {
    for (const t of TABELLEN) daten[t] = (await db.table(t).toArray()) as Zeile[];
  });
  daten.messwerte = await Promise.all(
    daten.messwerte.map(async (m) => (m.foto instanceof Blob ? { ...m, foto: await fotoZuText(m.foto) } : m)),
  );
  return { format: FORMAT, schemaVersion: SCHEMA_VERSION, erstelltAm: jetzt.toISOString(), daten };
}

export function dateiname(jetzt: Date): string {
  const zwei = (n: number) => String(n).padStart(2, '0');
  return `gym-sicherung-${jetzt.getFullYear()}-${zwei(jetzt.getMonth() + 1)}-${zwei(jetzt.getDate())}.json`;
}

/** Prüft eine Datei vollständig, bevor irgendetwas geändert wird. */
export function leseSicherung(inhalt: string): Sicherung {
  let roh: unknown;
  try {
    roh = JSON.parse(inhalt);
  } catch {
    throw new SicherungsFehler('Diese Datei lässt sich nicht lesen. Wähle eine Datei, deren Name mit „gym-sicherung“ beginnt.');
  }
  const s = roh as Partial<Sicherung> | null;
  if (typeof s !== 'object' || s === null || s.format !== FORMAT || typeof s.daten !== 'object' || s.daten === null) {
    throw new SicherungsFehler('Das ist keine Sicherung dieser App. Wähle eine Datei, deren Name mit „gym-sicherung“ beginnt.');
  }
  if (!Number.isInteger(s.schemaVersion) || !text(s.erstelltAm) || Number.isNaN(Date.parse(s.erstelltAm!))) {
    throw new SicherungsFehler('Der Sicherung fehlen wichtige Angaben. Nimm eine andere Sicherung.');
  }
  if (s.schemaVersion! > SCHEMA_VERSION) {
    throw new SicherungsFehler('Die Sicherung stammt aus einer neueren App-Version. Aktualisiere zuerst die App.');
  }
  const daten = {} as Record<TabellenName, Zeile[]>;
  for (const t of TABELLEN) {
    const zeilen = (s.daten as Record<string, unknown>)[t];
    const ids = new Set<string>();
    const gueltig = Array.isArray(zeilen) && zeilen.every((z: Zeile | null) => {
      if (typeof z !== 'object' || z === null || !text(z.id) || ids.has(z.id as string)) return false;
      ids.add(z.id as string);
      return Object.entries(PFLICHT[t]).every(([feld, pruefe]) => pruefe(z[feld]));
    });
    if (!gueltig) throw new SicherungsFehler('Die Sicherung ist beschädigt oder unvollständig. Deine Daten sind unverändert.');
    daten[t] = zeilen as Zeile[];
  }
  return { format: FORMAT, schemaVersion: s.schemaVersion!, erstelltAm: s.erstelltAm!, daten };
}

/** Ersetzt alle Daten in einem Schritt. Geht etwas schief, bleibt der alte Stand. */
export async function spieleEin(db: GymDatenbank, s: Sicherung): Promise<void> {
  const messwerte = s.daten.messwerte.map((m) => (istFotoText(m.foto) ? { ...m, foto: textZuFoto(m.foto) } : m));
  await db.transaction('rw', db.tables, async () => {
    for (const t of TABELLEN) {
      await db.table(t).clear();
      await db.table(t).bulkAdd(t === 'messwerte' ? messwerte : s.daten[t]);
    }
    // Der Stand entspricht jetzt genau dieser Datei.
    await db.einstellungen.put({ id: 'letzteSicherung', wert: s.erstelltAm });
  });
}

export interface Umfang { workouts: number; laeufe: number; messwerte: number }
export const umfangDatei = (s: Sicherung): Umfang => ({
  workouts: s.daten.workouts.length, laeufe: s.daten.laeufe.length, messwerte: s.daten.messwerte.length,
});
export async function umfangDatenbank(db: GymDatenbank): Promise<Umfang> {
  const [workouts, laeufe, messwerte] = await Promise.all([db.workouts.count(), db.laeufe.count(), db.messwerte.count()]);
  return { workouts, laeufe, messwerte };
}
