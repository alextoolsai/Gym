import type { Beschwerde, Schwerpunkt } from '../db/typen';

/**
 * Bewegungsmuster und passende Übungen, beste zuerst. Der Planer wählt daraus nach
 * Mischung, Erfahrung, Beschwerden und Ort.
 */
export type Rolle = 'haupt' | 'neben' | 'iso' | 'rumpf';
const m = (rolle: Rolle, uebungen: string) => ({ rolle, uebungen: uebungen.split(' ') });
export const MUSTER = {
  knie: m('haupt', 'kniebeuge beinpresse goblet-squat hackenschmidt frontkniebeuge kniebeuge-ohne split-squat-ohne'),
  huefte: m('haupt', 'rumaenisches-kreuzheben rumaenisches-kreuzheben-kurzhantel kabel-durchzug kreuzheben kreuzheben-einbeinig'),
  gesaess: m('haupt', 'hueftheben hueftstrecker-maschine kabel-durchzug kabel-kickback sumo-kniebeuge-kurzhantel hueftheben-einbeinig glute-bridge'),
  einbeinig: m('neben', 'bulgarian-split-squat ausfallschritt-kurzhantel step-up-kurzhantel beinpresse ausfallschritt-rueckwaerts split-squat-ohne'),
  beinbeuger: m('iso', 'beinbeuger-sitzend beinbeuger-liegend rumaenisches-kreuzheben-kurzhantel beinbeuger-handtuch kreuzheben-einbeinig'),
  beinstrecker: m('iso', 'beinstrecker goblet-squat hackenschmidt wandsitz'),
  waden: m('iso', 'wadenheben wadenheben-sitzend wadenpresse wadenheben-einbeinig'),
  innen: m('iso', 'adduktoren sumo-kniebeuge-kurzhantel seitlicher-ausfallschritt'),
  aussen: m('iso', 'abduktoren kabel-kickback seitliches-beinheben'),
  druecken: m('haupt', 'bankdruecken bankdruecken-kurzhantel brustpresse liegestuetz liegestuetz-erhoeht'),
  schraeg: m('neben', 'schraegbankdruecken-kurzhantel schraegbankdruecken-langhantel brustpresse liegestuetz-fuesse-hoch liegestuetz-erhoeht'),
  ueberkopf: m('neben', 'schulterdruecken schulterpresse arnold-press schulterdruecken-langhantel pike-liegestuetz'),
  brust: m('iso', 'fliegende-kabel butterfly fliegende-kurzhantel liegestuetz-erhoeht'),
  ziehen: m('haupt', 'latzug klimmzug klimmzug-unterstuetzt latzug-eng latzug-untergriff rudern-kurzhantel latziehen-bauchlage'),
  rudern: m('haupt', 'rudern-brustgestuetzt kabelrudern rudern-bank-kurzhantel rudern-kurzhantel t-bar-rudern rudern-langhantel umgekehrtes-rudern rudern-rucksack'),
  hintereSchulter: m('iso', 'face-pulls reverse-butterfly reverse-fly-kurzhantel ytw-heben reverse-snow-angels'),
  seitheben: m('iso', 'seitheben-kurzhantel seitheben-kabel pike-liegestuetz'),
  rotation: m('iso', 'aussenrotation-kabel reverse-fly-kurzhantel ytw-heben'),
  bizeps: m('iso', 'curls-kurzhantel bizeps-kabel hammercurls curls-maschine curls-schraegbank bizeps-rucksack klimmzug-untergriff'),
  trizeps: m('iso', 'trizeps-kabel trizeps-ueberkopf-kabel stirndruecken-kurzhantel dipmaschine enge-liegestuetz'),
  bauch: m('rumpf', 'unterarmstuetz crunch-kabel dead-bug bauchmaschine beinheben-liegend hollow-hold crunch'),
  seite: m('rumpf', 'seitstuetz pallof-press holzhacker rumpfrotation-maschine seitstuetz-hueftheben'),
  unterRuecken: m('rumpf', 'rueckenstrecker bird-dog superman'),
} as const;
export type Muster = keyof typeof MUSTER;

export type Teil = 'oben' | 'unten' | 'ganz';
/** Einheiten: das Wichtigste steht vorn. Reicht die Zeit nicht, fällt von hinten weg. */
export const EINHEITEN: Record<string, { titel: string; teil: Teil; muster: Muster[]; /** Passt nicht zum Namen der Einheit. */ ohne?: Muster[] }> = {
  GA: { titel: 'Ganzkörper A', teil: 'ganz', muster: ['knie', 'druecken', 'rudern', 'beinbeuger', 'seitheben', 'bauch', 'bizeps', 'waden'] },
  GB: { titel: 'Ganzkörper B', teil: 'ganz', muster: ['huefte', 'ziehen', 'ueberkopf', 'einbeinig', 'hintereSchulter', 'seite', 'trizeps', 'waden'] },
  GC: { titel: 'Ganzkörper C', teil: 'ganz', muster: ['gesaess', 'schraeg', 'rudern', 'beinstrecker', 'ziehen', 'bauch', 'bizeps', 'trizeps'] },
  OA: { titel: 'Oberkörper A', teil: 'oben', muster: ['druecken', 'rudern', 'ueberkopf', 'ziehen', 'trizeps', 'bizeps', 'seitheben', 'hintereSchulter'] },
  OB: { titel: 'Oberkörper B', teil: 'oben', muster: ['ziehen', 'schraeg', 'rudern', 'seitheben', 'hintereSchulter', 'bizeps', 'trizeps', 'brust'] },
  UA: { titel: 'Unterkörper A', teil: 'unten', muster: ['knie', 'huefte', 'beinstrecker', 'beinbeuger', 'waden', 'bauch', 'innen', 'aussen'] },
  UB: { titel: 'Unterkörper B', teil: 'unten', muster: ['gesaess', 'einbeinig', 'beinbeuger', 'waden', 'seite', 'beinstrecker', 'aussen', 'innen'] },
  DR: { titel: 'Drücken', teil: 'oben', muster: ['druecken', 'ueberkopf', 'schraeg', 'seitheben', 'trizeps', 'brust', 'bauch'], ohne: ['ziehen', 'rudern', 'hintereSchulter', 'bizeps'] },
  ZI: { titel: 'Ziehen', teil: 'oben', muster: ['ziehen', 'rudern', 'hintereSchulter', 'bizeps', 'unterRuecken', 'rotation', 'seite'], ohne: ['druecken', 'schraeg', 'brust', 'trizeps', 'ueberkopf', 'seitheben'] },
  RU: { titel: 'Rücken und Haltung', teil: 'oben', muster: ['ziehen', 'rudern', 'hintereSchulter', 'schraeg', 'unterRuecken', 'bauch', 'rotation', 'bizeps'] },
  BE: { titel: 'Beine', teil: 'unten', muster: ['knie', 'huefte', 'beinstrecker', 'waden', 'bauch', 'beinbeuger', 'aussen'] },
  GH: { titel: 'Ganzkörper', teil: 'ganz', muster: ['gesaess', 'rudern', 'einbeinig', 'hintereSchulter', 'seite', 'ueberkopf', 'ziehen', 'waden'] },
};
/** Aufteilung für 2 bis 6 Krafttage. Jeder große Muskel kommt mindestens zweimal pro Woche dran. */
export const AUFTEILUNG: Record<'normal' | 'haltung', string[][]> = {
  normal: [['GA', 'GB'], ['GA', 'GB', 'GC'], ['OA', 'UA', 'OB', 'UB'], ['OA', 'UA', 'DR', 'ZI', 'UB'], ['DR', 'ZI', 'UA', 'OA', 'RU', 'UB']],
  haltung: [['RU', 'GA'], ['RU', 'BE', 'GH'], ['RU', 'BE', 'OB', 'UB'], ['RU', 'BE', 'OA', 'GH', 'ZI'], ['RU', 'BE', 'OA', 'ZI', 'UB', 'GH']],
};

export const SCHWERPUNKTE: Record<Schwerpunkt, { name: string; teil: Teil; muster: Muster[]; muskeln: string[] }> = {
  beine: { name: 'Beine', teil: 'unten', muster: ['knie', 'beinstrecker', 'beinbeuger'], muskeln: ['Oberschenkel vorne', 'Beinrückseite'] },
  gesaess: { name: 'Gesäß', teil: 'unten', muster: ['gesaess', 'aussen', 'einbeinig'], muskeln: ['Gesäß'] },
  ruecken: { name: 'Rücken', teil: 'oben', muster: ['rudern', 'ziehen', 'hintereSchulter'], muskeln: ['Latissimus', 'Oberer Rücken', 'Hintere Schulter'] },
  brust: { name: 'Brust', teil: 'oben', muster: ['druecken', 'schraeg', 'brust'], muskeln: ['Brust'] },
  schultern: { name: 'Schultern', teil: 'oben', muster: ['seitheben', 'hintereSchulter', 'ueberkopf'], muskeln: ['Schultern', 'Hintere Schulter'] },
  arme: { name: 'Arme', teil: 'oben', muster: ['bizeps', 'trizeps'], muskeln: ['Bizeps', 'Trizeps'] },
  bauch: { name: 'Bauch', teil: 'ganz', muster: ['bauch', 'seite'], muskeln: ['Bauch', 'Seitlicher Rumpf'] },
};

/** Bei Beschwerden lässt der Planer diese Übungen weg oder nimmt sie nur ungern. */
export const BESCHWERDEN: Record<Beschwerde, { name: string; meiden: string; ungern: string; hinweis: string }> = {
  knie: {
    name: 'Knie', hinweis: 'Knie: keine Ausfallschritte, kein Beinstrecker, dafür mehr Gesäß und Beinrückseite.', ungern: 'kniebeuge hackenschmidt kniebeuge-ohne',
    meiden: 'bulgarian-split-squat split-squat-ohne ausfallschritt-kurzhantel ausfallschritt-langhantel ausfallschritt-rueckwaerts step-up-kurzhantel seitlicher-ausfallschritt wandsitz beinstrecker frontkniebeuge',
  },
  ruecken: {
    name: 'Unterer Rücken', hinweis: 'Unterer Rücken: kein schweres Kreuzheben oder freies Rudern, dafür gestützte Übungen und mehr Rumpf.', ungern: 'kniebeuge rumaenisches-kreuzheben-kurzhantel kabelrudern',
    meiden: 'kreuzheben sumo-kreuzheben good-morning rumaenisches-kreuzheben rudern-langhantel t-bar-rudern schulterdruecken-langhantel frontkniebeuge superman',
  },
  schulter: {
    name: 'Schulter', hinweis: 'Schulter: nichts über Kopf, dafür Außenrotation und hintere Schulter.', ungern: 'bankdruecken klimmzug-unterstuetzt seitheben-kurzhantel',
    meiden: 'schulterdruecken schulterpresse arnold-press schulterdruecken-langhantel schulterdruecken-rucksack pike-liegestuetz dips klimmzug klimmzug-untergriff schraegbankdruecken-langhantel liegestuetz-fuesse-hoch',
  },
};
export const ERSATZ: Partial<Record<Beschwerde, Partial<Record<Muster, Muster>>>> = {
  knie: { einbeinig: 'gesaess', beinstrecker: 'beinbeuger' }, schulter: { ueberkopf: 'rotation' },
};

/**
 * Einstiegsgewicht für etwa 10 Wiederholungen als Anteil am Körpergewicht, bezogen auf
 * untrainierte Männer. Bei Kurzhanteln je Hantel, beim Klimmzug die Hilfe der Maschine.
 */
export const STARTANTEIL: Record<string, number> = {
  kniebeuge: 0.55, frontkniebeuge: 0.42, kreuzheben: 0.75, 'sumo-kreuzheben': 0.7, 'rumaenisches-kreuzheben': 0.5, 'good-morning': 0.25, 'ausfallschritt-langhantel': 0.3, hueftheben: 0.65,
  'goblet-squat': 0.2, 'bulgarian-split-squat': 0.1, 'ausfallschritt-kurzhantel': 0.12, 'step-up-kurzhantel': 0.1, 'rumaenisches-kreuzheben-kurzhantel': 0.2, 'einbeiniges-kreuzheben-kurzhantel': 0.12, 'sumo-kniebeuge-kurzhantel': 0.25, 'kettlebell-swing': 0.2,
  beinpresse: 1.1, hackenschmidt: 0.6, beinstrecker: 0.4, 'beinbeuger-liegend': 0.3, 'beinbeuger-sitzend': 0.35, adduktoren: 0.4, abduktoren: 0.4, wadenheben: 0.6, 'wadenheben-sitzend': 0.4, wadenpresse: 0.9, 'hueftstrecker-maschine': 0.35, 'kabel-durchzug': 0.35, 'kabel-kickback': 0.1,
  latzug: 0.55, 'latzug-eng': 0.55, 'latzug-untergriff': 0.55, 'ueberzug-kabel': 0.25, kabelrudern: 0.5, 'rudern-brustgestuetzt': 0.45, 'rudern-kabel-einarmig': 0.25, 't-bar-rudern': 0.4, 'rudern-langhantel': 0.42, 'rudern-kurzhantel': 0.22, 'rudern-bank-kurzhantel': 0.15, 'shrugs-kurzhantel': 0.25,
  'face-pulls': 0.18, 'reverse-butterfly': 0.25, 'reverse-fly-kurzhantel': 0.05, 'aussenrotation-kabel': 0.05, 'klimmzug-unterstuetzt': 0.45,
  bankdruecken: 0.5, 'schraegbankdruecken-langhantel': 0.42, 'enges-bankdruecken': 0.42, 'schulterdruecken-langhantel': 0.3, 'bankdruecken-kurzhantel': 0.19, 'schraegbankdruecken-kurzhantel': 0.16, 'fliegende-kurzhantel': 0.09, brustpresse: 0.45, butterfly: 0.35, 'fliegende-kabel': 0.1,
  schulterdruecken: 0.13, 'arnold-press': 0.11, schulterpresse: 0.3, 'seitheben-kurzhantel': 0.06, 'seitheben-kabel': 0.05,
  'curls-langhantel': 0.25, 'curls-kurzhantel': 0.1, 'curls-schraegbank': 0.08, hammercurls: 0.11, 'curls-maschine': 0.2, 'bizeps-kabel': 0.2, 'trizeps-kabel': 0.22, 'trizeps-ueberkopf-kabel': 0.17, 'stirndruecken-kurzhantel': 0.07, dipmaschine: 0.4, handgelenkbeugen: 0.07,
  'crunch-kabel': 0.3, 'pallof-press': 0.12, holzhacker: 0.14, bauchmaschine: 0.3, 'rumpfrotation-maschine': 0.25,
};
