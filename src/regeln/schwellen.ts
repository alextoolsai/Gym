/** Alle Schwellenwerte der App an einer Stelle. */
export const SCHWELLEN = {
  /** So viele Einheiten bilden je einen Vergleichsblock (letzte 3 gegen die 3 davor). */
  einheitenJeVergleich: 3,
  /** Ab so vielen vergleichbaren Läufen gibt es ein Urteil. */
  laeufeFuerVergleich: 2,
  /** Nach so vielen Tagen erinnert die App an eine Sicherung. */
  tageBisSicherungErinnerung: 7,
  /** Anteil der Sätze, der in leichteren Wochen übrig bleibt (etwa 40 % weniger). */
  saetzeInLeichterenWochen: 0.6,
  /** Schwerstes Gewicht, das Hantelrack und Gewichtsblock anbieten. Von Hand geht mehr. */
  schwersteKurzhantelKg: 50,
  schwersterBlockKg: 300,
  /** Ab so vielen fälligen Einheiten zeigt die Trainingstreue eine Prozentzahl. */
  einheitenFuerTreue: 4,
  /** Ab so vielen Sätzen für Oberschenkel und Gesäß gilt eine Einheit als schwer für die Beine. */
  saetzeSchwereBeine: 6,
  /** Außerhalb dieses Tempos (Sek. pro km) fragt die Laufeingabe nach. */
  tempoPlausibelSek: [150, 900],
} as const;
