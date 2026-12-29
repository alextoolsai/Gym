/** Datum als JJJJ-MM-TT, Zeitpunkte als ISO-Zeichenkette, Wochentage 0 = Montag. */
export type Datum = string;
export type Zeitpunkt = string;

export interface Uebung {
  id: string;
  name: string;
  art: 'kraft' | 'koerpergewicht' | 'dehnen' | 'mobilitaet' | 'ausdauer';
  muskelgruppen: string[];
  equipment: string[];
  niveau: 'anfang' | 'mittel' | 'fortgeschritten';
  kurztext: { ausgangsposition: string; ausfuehrung: string; fehler: string };
  alternativeUnterwegsId?: string;
  messart: 'gewicht' | 'wiederholungen' | 'sekunden';
  geraetetyp: 'langhantel' | 'kurzhantel' | 'block' | 'ohne';
  /** Abstufung des Gewichtsblocks in kg, je Übung einstellbar. */
  abstufungKg?: number;
  /** Wiederholungen oder Sekunden zählen je Seite. */
  jeSeite?: boolean;
  /** Das Gewicht hilft (Klimmzugmaschine): weniger ist schwerer. */
  hilfsgewicht?: boolean;
  pauseSek: number;
}

export interface UebungsVorgabe {
  uebungId: string; saetze: number; von: number; bis: number;
  /** Pause nach jedem Satz. Fehlt sie, gilt die der Übung. */
  pauseSek?: number;
}

export type LaufTyp = 'locker' | 'lang' | 'tempo' | 'intervalle' | 'test';
export interface LaufVorgabe {
  typ: LaufTyp;
  /** Strecke, die eingetragen wird, bei Tempo und Intervallen ohne Ein- und Auslaufen. */
  km: number;
  anzahl?: number;
  /** Zieltempo in Sekunden pro Kilometer. */
  paceVon?: number;
  paceBis?: number;
}

export interface Ziel {
  id: string;
  art: string;
  bezeichnung: string;
  startwert?: number;
  zielwert?: number;
  zieldatum?: Datum;
  rang: 'haupt' | 'neben';
  /** Ziel für eine einzelne Übung (art „uebung“). */
  uebungId?: string;
}

export type Hauptziel = 'muskelaufbau' | 'kraft' | 'definition' | 'fitness' | 'ausdauer' | 'haltung';
export type Schwerpunkt = 'beine' | 'gesaess' | 'ruecken' | 'brust' | 'schultern' | 'arme' | 'bauch';
export type Trainingsort = 'studio' | 'zuhause' | 'ohne';
export type Beschwerde = 'knie' | 'ruecken' | 'schulter';
/** Anteile in Prozent, zusammen 100. */
export interface Mischung { maschine: number; frei: number; koerper: number }
/** Messbares Ziel des Plans: Kraftzuwachs in Prozent, Körpergewicht in kg oder Strecke in km. */
export interface Zielvorgabe { art: 'kraft' | 'gewicht' | 'strecke'; start: number; wert: number }

/** Antworten, aus denen der Planer einen Plan baut. */
export interface Planwunsch {
  haupt: Hauptziel;
  schwerpunkte: Schwerpunkt[];
  beweglich: boolean;
  ort: Trainingsort;
  mischung: Mischung;
  wochen: number;
  krafttage: number[];
  ausdauertage: number[];
  ausdauerart: 'laufen' | 'geraet';
  /** So weit geht es zu Beginn am Stück. */
  startKm: number;
  minuten: number;
  ziel?: Zielvorgabe;
  /** Übungen selbst zusammengestellt. */
  selbst?: boolean;
}

/** Form bis Version 0.7. Wird nur noch gelesen. */
export interface AlterWunsch {
  haupt: 'ruecken-beine' | 'ruecken' | 'beine' | 'oberkoerper' | 'muskelaufbau';
  neben: ('laufleistung' | 'beweglichkeit' | 'schultern' | 'ausdauer' | 'muskelaufbau')[];
  wochen: number;
  krafttage: number[];
  lauftage: number[];
  minuten: number;
}

export interface Plan {
  id: string;
  zielIds: string[];
  startdatum: Datum;
  laufzeitWochen: number;
  krafttage: number[];
  lauftage: number[];
  leichtereWochen: number[];
  /** Fehlt beim festen Startplan. */
  wunsch?: Planwunsch | AlterWunsch;
}

export type AusfallGrund = 'krank' | 'verletzt' | 'beruflich' | 'zeit' | 'lust' | 'sonstiges';
export interface Ausfall { grund: AusfallGrund; notiz?: string; eingetragenAm: Zeitpunkt }

export interface Planeinheit {
  id: string;
  planId: string;
  woche: number;
  tag: number;
  typ: 'kraft' | 'lauf';
  titel: string;
  uebungen: UebungsVorgabe[];
  /** Tag, an dem die Einheit jetzt liegt. Beim Verschieben ändert sich nur dieses Feld. */
  datum: Datum;
  optional: boolean;
  leichter: boolean;
  lauf?: LaufVorgabe;
  /** Verbindet dieselbe Einheit über die Wochen. Gesetzt, sobald du sie angepasst oder selbst angelegt hast. */
  vorlage?: string;
  /** Fällt aus. Ein Grund ist immer Pflicht. */
  ausfall?: Ausfall;
}

export interface Workout {
  id: string;
  datum: Datum;
  begonnenAm: Zeitpunkt;
  planeinheitId?: string;
  status: 'laufend' | 'abgeschlossen' | 'abgebrochen';
  unterwegs: boolean;
  leichtereWoche: boolean;
  titel: string;
  /** Kopie der Vorgaben beim Start, damit spätere Planänderungen das Workout nicht verändern. */
  uebungen: UebungsVorgabe[];
  /** Stelle, an der es weitergeht. */
  position: number;
  beendetAm?: Zeitpunkt;
  pauseBis?: Zeitpunkt;
  notiz?: string;
}

export interface Satz {
  id: string;
  workoutId: string;
  uebungId: string;
  nummer: number;
  gewichtKg?: number;
  wiederholungen?: number;
  sekunden?: number;
  reserve?: number;
  gespeichertAm: Zeitpunkt;
}

export interface Lauf {
  id: string;
  datum: Datum;
  typ: LaufTyp;
  distanzKm: number;
  dauerSek: number;
  paceSekProKm: number;
  test: boolean;
  planeinheitId?: string;
}

export interface Messwert {
  id: string;
  datum: Datum;
  art: string;
  wert?: number;
  foto?: Blob;
}

export interface EinstellungsWerte {
  /** Einmalige Umstellung zum Jahreswechsel 2026/27 ist erledigt. */
  jahreswechselEingerichtet: boolean;
  rueckenstartEingerichtet: boolean;
  einLaufEingerichtet: boolean;
  groesseCm: number;
  geburtsjahr: number;
  /** Für Startgewichte, Vergleichstabellen und Vorschläge. */
  geschlecht: 'm' | 'w';
  erfahrung: Uebung['niveau'];
  beschwerden: Beschwerde[];
  /** Älteres Laufergebnis als Vergleich, bis es einen Testlauf gibt. */
  ausgangslauf: { km: number; sek: number };
  profilEingerichtet: boolean;
  /** Workouts starten mit Übungen ohne Geräte. */
  unterwegs: boolean;
  stangeKg: number;
  kurzhantelSchrittKg: number;
  scheibe25: boolean;
  letzteSicherung: Zeitpunkt;
}

export interface Einstellung {
  id: keyof EinstellungsWerte;
  wert: EinstellungsWerte[keyof EinstellungsWerte];
}
