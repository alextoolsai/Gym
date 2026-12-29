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
}

export interface Ziel {
  id: string;
  art: string;
  bezeichnung: string;
  startwert?: number;
  zielwert?: number;
  zieldatum?: Datum;
  rang: 'haupt' | 'neben';
}

export interface Plan {
  id: string;
  zielIds: string[];
  startdatum: Datum;
  laufzeitWochen: number;
  krafttage: number[];
  lauftage: number[];
  leichtereWochen: number[];
}

export interface Planeinheit {
  id: string;
  planId: string;
  woche: number;
  tag: number;
  typ: 'kraft' | 'lauf';
  titel: string;
  uebungen: { uebungId: string; saetze: number; von: number; bis: number }[];
}

export interface Workout {
  id: string;
  datum: Datum;
  begonnenAm: Zeitpunkt;
  planeinheitId?: string;
  status: 'laufend' | 'abgeschlossen' | 'abgebrochen';
  unterwegs: boolean;
  leichtereWoche: boolean;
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
}

export interface Lauf {
  id: string;
  datum: Datum;
  typ: 'locker' | 'lang' | 'tempo' | 'intervalle' | 'test';
  distanzKm: number;
  dauerSek: number;
  paceSekProKm: number;
  test: boolean;
}

export interface Messwert {
  id: string;
  datum: Datum;
  art: string;
  wert?: number;
  foto?: Blob;
}

export interface EinstellungsWerte {
  stangeKg: number;
  kurzhantelSchrittKg: number;
  scheibe25: boolean;
  letzteSicherung: Zeitpunkt;
}

export interface Einstellung {
  id: keyof EinstellungsWerte;
  wert: EinstellungsWerte[keyof EinstellungsWerte];
}
