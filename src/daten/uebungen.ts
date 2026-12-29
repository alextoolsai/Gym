import type { Uebung } from '../db/typen';

type Kurz = [ausgangsposition: string, ausfuehrung: string, fehler: string];
type Rest = Partial<Pick<Uebung, 'abstufungKg' | 'jeSeite' | 'hilfsgewicht' | 'messart' | 'niveau' | 'art'>>;
export const u = (
  id: string, name: string, geraetetyp: Uebung['geraetetyp'], equipment: string, muskelgruppen: string[], pauseSek: number, kurz: Kurz, rest: Rest = {},
): Uebung => ({
  id, name, geraetetyp, equipment: [equipment], muskelgruppen, pauseSek,
  art: 'kraft', niveau: 'anfang', messart: geraetetyp === 'ohne' ? 'wiederholungen' : 'gewicht',
  kurztext: { ausgangsposition: kurz[0], ausfuehrung: kurz[1], fehler: kurz[2] },
  ...(geraetetyp === 'block' ? { abstufungKg: 5 } : {}), ...rest,
});

/** Die Startübungen aus dem Konzept. An erster Stelle steht immer der Hauptmuskel. */
export const STARTUEBUNGEN: Uebung[] = [
  u('kniebeuge', 'Kniebeuge', 'langhantel', 'Langhantel', ['Oberschenkel vorne', 'Gesäß'], 150, [
    'Stange auf dem oberen Rücken, Füße etwa schulterbreit, Zehen leicht nach außen.',
    'Beuge Hüfte und Knie gleichzeitig, so tief dein Rücken stabil bleibt. Drück dich über den ganzen Fuß hoch.',
    'Die Fersen heben ab oder die Knie fallen nach innen.'], { niveau: 'mittel' }),
  u('rumaenisches-kreuzheben', 'Rumänisches Kreuzheben', 'langhantel', 'Langhantel', ['Beinrückseite', 'Gesäß', 'Unterer Rücken'], 150, [
    'Aufrechter Stand, Stange vor den Oberschenkeln, Knie leicht gebeugt.',
    'Schieb die Hüfte nach hinten und führ die Stange nah an den Beinen hinab, bis die Beinrückseite spannt. Dann Hüfte nach vorn.',
    'Der Rücken wird rund oder die Stange entfernt sich von den Beinen.'], { niveau: 'mittel' }),
  u('beinpresse', 'Beinpresse', 'block', 'Maschine', ['Oberschenkel vorne', 'Gesäß'], 120, [
    'Rücken und Becken liegen fest an, Füße schulterbreit auf der Platte.',
    'Senk das Gewicht, bis die Knie etwa im rechten Winkel stehen, und drück es gleichmäßig weg.',
    'Das Becken rollt unten ein oder die Knie werden oben hart durchgestreckt.']),
  u('wadenheben', 'Wadenheben', 'block', 'Maschine', ['Waden'], 60, [
    'Fußballen auf der Kante, Fersen frei.',
    'Senk die Fersen tief ab, heb sie so hoch wie möglich und halt oben kurz.',
    'Wippen mit Schwung statt voller Bewegung.']),
  u('unterarmstuetz', 'Unterarmstütz', 'ohne', 'Ohne Geräte', ['Bauch'], 60, [
    'Unterarme unter den Schultern, Körper von Kopf bis Ferse gerade.',
    'Spann Bauch und Gesäß an, halt die Position und atme ruhig weiter.',
    'Die Hüfte hängt durch oder steht zu hoch.'], { messart: 'sekunden', art: 'koerpergewicht' }),
  u('latzug', 'Latzug', 'block', 'Kabelzug', ['Latissimus', 'Bizeps'], 90, [
    'Oberschenkel fixiert, Griff etwas breiter als die Schultern, Brust aufrecht.',
    'Zieh die Ellbogen nach unten, bis die Stange zur oberen Brust kommt. Langsam zurück.',
    'Weites Zurücklehnen und Ziehen mit Schwung.']),
  u('rudern-brustgestuetzt', 'Rudern, brustgestützt', 'block', 'Maschine', ['Oberer Rücken', 'Latissimus'], 90, [
    'Brust liegt am Polster an, Arme gestreckt, Schultern tief.',
    'Zieh die Ellbogen nach hinten und führ die Schulterblätter zusammen. Halt kurz und lass langsam nach.',
    'Die Schultern wandern zu den Ohren oder die Brust löst sich vom Polster.']),
  u('face-pulls', 'Face Pulls', 'block', 'Kabelzug', ['Hintere Schulter', 'Oberer Rücken'], 75, [
    'Seil etwa auf Gesichtshöhe, ein Schritt zurück, Arme gestreckt.',
    'Zieh das Seil Richtung Stirn, die Ellbogen bleiben hoch, die Hände drehen nach außen.',
    'Zu viel Gewicht, sodass der ganze Körper mitzieht.'], { abstufungKg: 2.5 }),
  u('schraegbankdruecken-kurzhantel', 'Schrägbankdrücken Kurzhantel', 'kurzhantel', 'Kurzhanteln', ['Brust', 'Schultern', 'Trizeps'], 90, [
    'Bank auf etwa 30 Grad, Hanteln neben der oberen Brust, Schulterblätter zusammen.',
    'Drück die Hanteln nach oben über die Schultern und senk sie kontrolliert ab.',
    'Die Ellbogen stehen im rechten Winkel vom Körper ab.']),
  u('rueckenstrecker', 'Rückenstrecker', 'ohne', 'Bank für Rückenstrecker', ['Unterer Rücken', 'Gesäß', 'Beinrückseite'], 75, [
    'Polster knapp unter der Hüfte, Füße fixiert, Arme vor der Brust.',
    'Senk den Oberkörper mit geradem Rücken ab und heb ihn, bis der Körper eine Linie bildet.',
    'Oben ins Hohlkreuz überstrecken.'], { art: 'koerpergewicht' }),
  u('bulgarian-split-squat', 'Bulgarian Split Squat', 'kurzhantel', 'Kurzhanteln', ['Oberschenkel vorne', 'Gesäß'], 90, [
    'Hinterer Fuß auf einer Bank, vorderer Fuß weit genug vorn, Hanteln neben dem Körper.',
    'Senk das hintere Knie Richtung Boden und drück dich über den vorderen Fuß hoch.',
    'Der Stand ist zu kurz, sodass die vordere Ferse abhebt.'], { jeSeite: true, niveau: 'mittel' }),
  u('hueftheben', 'Hüftheben', 'langhantel', 'Langhantel', ['Gesäß', 'Beinrückseite'], 120, [
    'Schulterblätter auf der Bank, Stange mit Polster über der Hüfte, Füße hüftbreit.',
    'Drück die Hüfte hoch, bis Oberkörper und Oberschenkel eine Linie bilden. Halt kurz.',
    'Die Bewegung kommt aus dem Hohlkreuz statt aus dem Gesäß.']),
  u('kabelrudern', 'Kabelrudern', 'block', 'Kabelzug', ['Oberer Rücken', 'Latissimus', 'Bizeps'], 90, [
    'Aufrecht sitzen, Knie leicht gebeugt, Arme gestreckt.',
    'Zieh den Griff zum Bauch, die Ellbogen bleiben nah am Körper. Langsam zurück.',
    'Der Oberkörper schaukelt vor und zurück.']),
  u('reverse-butterfly', 'Reverse Butterfly', 'block', 'Maschine', ['Hintere Schulter', 'Oberer Rücken'], 75, [
    'Brust am Polster, Griffe auf Schulterhöhe, Ellbogen leicht gebeugt.',
    'Führ die Arme im Bogen nach hinten, bis sie auf Höhe der Schultern sind. Langsam zurück.',
    'Die Schultern ziehen hoch zu den Ohren.']),
  u('dead-bug', 'Dead Bug', 'ohne', 'Ohne Geräte', ['Bauch'], 60, [
    'Rückenlage, Arme nach oben, Hüfte und Knie im rechten Winkel, unterer Rücken am Boden.',
    'Streck einen Arm und das gegenüberliegende Bein langsam aus und komm zurück. Dann die andere Seite.',
    'Der untere Rücken hebt vom Boden ab.'], { jeSeite: true, art: 'koerpergewicht' }),
  u('klimmzug-unterstuetzt', 'Klimmzug mit Unterstützung', 'block', 'Klimmzugmaschine', ['Latissimus', 'Oberer Rücken', 'Bizeps'], 120, [
    'Knie auf dem Polster, Griff etwas breiter als die Schultern, Arme gestreckt.',
    'Zieh dich hoch, bis das Kinn über den Griffen ist, und lass dich langsam ab.',
    'Halbe Wiederholungen, bei denen die Arme unten gebeugt bleiben.'], { hilfsgewicht: true }),
  u('schulterdruecken', 'Schulterdrücken', 'kurzhantel', 'Kurzhanteln', ['Schultern', 'Trizeps'], 90, [
    'Aufrecht sitzen, Hanteln auf Schulterhöhe, Bauch angespannt.',
    'Drück die Hanteln nach oben, bis die Arme fast gestreckt sind, und senk sie langsam.',
    'Starkes Hohlkreuz beim Drücken.']),
  u('bizeps-kabel', 'Bizeps am Kabel', 'block', 'Kabelzug', ['Bizeps'], 60, [
    'Aufrechter Stand, Rolle unten, Ellbogen am Körper.',
    'Beug die Arme, ohne die Ellbogen zu bewegen, und lass langsam nach.',
    'Schwung aus der Hüfte.'], { abstufungKg: 2.5 }),
  u('trizeps-kabel', 'Trizeps am Kabel', 'block', 'Kabelzug', ['Trizeps'], 60, [
    'Aufrechter Stand, Rolle oben, Ellbogen am Körper.',
    'Streck die Arme nach unten durch und lass langsam nach.',
    'Die Ellbogen wandern nach vorn.'], { abstufungKg: 2.5 }),
  u('seitstuetz', 'Seitstütz', 'ohne', 'Ohne Geräte', ['Seitlicher Rumpf'], 60, [
    'Seitlage, Unterarm unter der Schulter, Beine gestreckt übereinander.',
    'Heb die Hüfte, bis der Körper eine Linie bildet, und halt die Position.',
    'Die Hüfte sinkt ab oder kippt nach hinten.'], { messart: 'sekunden', jeSeite: true, art: 'koerpergewicht' }),
];

export const GRUPPEN: [name: string, hauptmuskeln: string[]][] = [
  ['Beine', ['Oberschenkel vorne', 'Beinrückseite', 'Gesäß', 'Waden', 'Oberschenkel innen', 'Hüftbeuger']],
  ['Rücken und Haltung', ['Latissimus', 'Oberer Rücken', 'Hintere Schulter', 'Unterer Rücken', 'Nacken']],
  ['Brust, Schultern, Arme', ['Brust', 'Schultern', 'Bizeps', 'Trizeps', 'Unterarme']],
  ['Rumpf', ['Bauch', 'Seitlicher Rumpf']],
];

/** Teilbereiche der Analyse. Eine Übung zählt dort, wo ihr Hauptmuskel liegt. */
export const TEILBEREICHE = {
  beine: { name: 'Beine', muskeln: ['Oberschenkel vorne', 'Beinrückseite', 'Gesäß', 'Waden', 'Oberschenkel innen'] },
  ruecken: { name: 'Rücken', muskeln: ['Latissimus', 'Oberer Rücken', 'Unterer Rücken', 'Hintere Schulter'] },
  brust: { name: 'Brust und Schultern', muskeln: ['Brust', 'Schultern'] },
  arme: { name: 'Arme', muskeln: ['Bizeps', 'Trizeps', 'Unterarme'] },
  rumpf: { name: 'Rumpf', muskeln: ['Bauch', 'Seitlicher Rumpf'] },
} as const satisfies Record<string, { name: string; muskeln: readonly string[] }>;
export type Teilbereich = keyof typeof TEILBEREICHE;

/** Stehen in der Analyse nur, wenn du sie trainiert hast. */
export const ZUSATZMUSKELN: readonly string[] = ['Oberschenkel innen', 'Unterarme'];
