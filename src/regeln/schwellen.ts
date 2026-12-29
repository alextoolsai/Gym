/** Alle Schwellenwerte der App an einer Stelle. */
export const SCHWELLEN = {
  /** So viele Einheiten bilden je einen Vergleichsblock (letzte 3 gegen die 3 davor). */
  einheitenJeVergleich: 3,
  /** Ab so vielen vergleichbaren Läufen gibt es ein Urteil. */
  laeufeFuerVergleich: 2,
  /** Nach so vielen Tagen erinnert die App an eine Sicherung. */
  tageBisSicherungErinnerung: 7,
} as const;
