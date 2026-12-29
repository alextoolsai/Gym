/** Alle Schwellenwerte der App an einer Stelle. */
export const SCHWELLEN = {
  /** So viele Einheiten bilden je einen Vergleichsblock (letzte 3 gegen die 3 davor). */
  einheitenJeVergleich: 3,
  /** Trend einer Übung oder eines Bereichs in Prozent: ab hier besser, ab hier schlechter. */
  krafttrendProzent: { besser: 2, schlechter: -5 },
  /** Nur Sätze bis zu dieser Zahl eignen sich, um die Maximalkraft zu schätzen. */
  wiederholungenFuerMaximalkraft: 12,
  /** Mehr zählt eine einzelne Übung im Durchschnitt nicht, damit Zeitübungen oder Tippfehler ihn nicht verzerren. */
  hoechsterBeitragProzent: 15,
  /** So viele Übungen brauchen einen Trend, bevor es ein Urteil für den ganzen Körper gibt. */
  uebungenFuerGesamturteil: 3,
  /** Liegt die letzte Einheit länger zurück, gilt der Trend nicht mehr. */
  trendGueltigTage: 42,
  /** Unterschiede bis hierher gelten im Vergleich mit dem letzten Mal als gleich. */
  gleichProzent: 0.5,
  /** Mitarbeitende Muskeln zählen im Umfang als halber Satz. */
  anteilNebenmuskel: 0.5,
  /** Stufen der Körperfigur in Sätzen der letzten 7 Tage. */
  figurStufen: [0.5, 5, 10],
  /** Laufurteil in Prozent, bezogen auf das Tempo. */
  lauftrendProzent: { besser: 1, schlechter: -2 },
  /** Läufe sind vergleichbar, wenn sich die Strecke höchstens um diesen Anteil unterscheidet. */
  laufStreckeAbweichung: 0.2,
  /** So lange gelten Tests und schnelle Läufe als aktuell. */
  ausdauerGueltigTage: 90,
  /** Kürzere Läufe taugen nicht für die Schätzung der VO₂max. */
  vo2AbKm: 1.5,
  /** WHO: Minuten pro Woche bei hoher Anstrengung (halb so viele wie bei mittlerer) und Krafttage. */
  whoLaufMinuten: 75,
  whoKrafttage: 2,
  /** Langsamer ist eher Gehen und zählt als mittlere Anstrengung, also halb. */
  gehenAbSekProKm: 540,
  /** WHO: BMI-Grenzen und Bauchumfang in cm (erhöhtes und deutlich erhöhtes Risiko). */
  bmi: [18.5, 25, 30, 35, 40],
  bauchCm: { m: [94, 102], w: [80, 88] },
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
  /** Steigerung im Training: Schritte in kg, Senkung in Prozent, Pause in Tagen. */
  steigerung: { schrittKg: 2.5, beineKg: 5, senkenProzent: 7.5, pauseTage: 14, pauseProzent: 10 },
  /** So lange stabil, bis die App eine Änderung vorschlägt. */
  stabilTage: 28,
  /**
   * Prognose: Trendlinie über so viele Tage, frühestens ab so vielen Einheiten und Tagen, höchstens so weit voraus.
   * Die Unsicherheit ist ein Anteil des Zuwachses: mindestens so groß wird sie angezeigt, darüber gibt es kein Datum.
   */
  prognose: { fensterTage: 56, einheiten: 6, mindestTage: 28, horizontTage: 182, mindestUnsicherheit: 0.2, hoechsteUnsicherheit: 0.5 },
  /** Planer: jede wievielte Woche leichter ist, Mindestzahl an Übungen und Aufbau der Läufe. */
  leichtereWocheAlle: 4,
  uebungenJeEinheit: 3,
  laufplan: { startKm: 3, schrittKm: 0.5, leichterAnteil: 0.75, hoechstensKm: 10, tempoAbWoche: 5 },
  /** Ab so vielen Sätzen für Oberschenkel und Gesäß gilt eine Einheit als schwer für die Beine. */
  saetzeSchwereBeine: 6,
  /** Außerhalb dieses Tempos (Sek. pro km) fragt die Laufeingabe nach. */
  tempoPlausibelSek: [150, 900],
} as const;
