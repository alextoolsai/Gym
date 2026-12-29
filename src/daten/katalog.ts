import type { Uebung } from '../db/typen';
import { STARTUEBUNGEN, u } from './uebungen';

/*
 * Die große Übungsliste, selbst verfasst und ohne fremde Texte oder Bilder.
 * Je Übung: Ausgangsposition, Ausführung, häufiger Fehler. Der Hauptmuskel steht vorn.
 */
type Rest = NonNullable<Parameters<typeof u>[7]>;
type Bau = (id: string, name: string, muskeln: string[], a: string, b: string, c: string, rest?: Rest) => Uebung;
const M: Rest = { niveau: 'mittel' }, F: Rest = { niveau: 'fortgeschritten' }, S: Rest = { jeSeite: true };
const lh: Bau = (id, n, m, a, b, c, r = {}) => u(id, n, 'langhantel', 'Langhantel', m, 120, [a, b, c], { ...M, ...r });
const kh: Bau = (id, n, m, a, b, c, r = {}) => u(id, n, 'kurzhantel', 'Kurzhanteln', m, 90, [a, b, c], r);
const ma: Bau = (id, n, m, a, b, c, r = {}) => u(id, n, 'block', 'Maschine', m, 90, [a, b, c], r);
const ka: Bau = (id, n, m, a, b, c, r = {}) => u(id, n, 'block', 'Kabelzug', m, 75, [a, b, c], { abstufungKg: 2.5, ...r });
const frei = (geraet: string): Bau => (id, n, m, a, b, c, r = {}) => u(id, n, 'ohne', geraet, m, 60, [a, b, c], { art: 'koerpergewicht', ...r });
const ow = frei('Ohne Geräte'), rs = frei('Rucksack'), ks = frei('Klimmzugstange'), ba = frei('Widerstandsband');
const de: Bau = (id, n, m, a, b, c, r = {}) => u(id, n, 'ohne', 'Ohne Geräte', m, 15, [a, b, c], { art: 'dehnen', messart: 'sekunden', ...r });
const mo: Bau = (id, n, m, a, b, c, r = {}) => u(id, n, 'ohne', 'Ohne Geräte', m, 15, [a, b, c], { art: 'mobilitaet', ...r });
const au = (geraet: string): Bau => (id, n, m, a, b, c, r = {}) => u(id, n, 'ohne', geraet, m, 60, [a, b, c], { art: 'ausdauer', messart: 'sekunden', ...r });
const ag = au('Ausdauergerät'), ao = au('Ohne Geräte');
const Z: Rest = { messart: 'sekunden' };
const VORN = 'Oberschenkel vorne', HINTEN = 'Beinrückseite', INNEN = 'Oberschenkel innen', KREIS = 'Herz und Kreislauf';

const BEINE = [
  lh('frontkniebeuge', 'Frontkniebeuge', [VORN, 'Gesäß', 'Oberer Rücken'], 'Stange liegt vorn auf den Schultern, Ellbogen hoch, Füße schulterbreit.', 'Geh mit aufrechtem Oberkörper tief und drück dich über den ganzen Fuß hoch.', 'Die Ellbogen sinken und der Oberkörper kippt nach vorn.', F),
  lh('kreuzheben', 'Kreuzheben', [HINTEN, 'Gesäß', 'Unterer Rücken', 'Oberer Rücken'], 'Stange über der Fußmitte, Griff knapp außerhalb der Beine, Rücken gerade.', 'Spann den Rumpf an, drück den Boden weg und führ die Stange nah am Körper, bis du aufrecht stehst.', 'Der untere Rücken wird beim Anheben rund.', F),
  lh('sumo-kreuzheben', 'Sumo-Kreuzheben', ['Gesäß', INNEN, HINTEN], 'Sehr breiter Stand, Zehen nach außen, Griff zwischen den Beinen.', 'Drück die Knie nach außen und richte Hüfte und Oberkörper gemeinsam auf.', 'Die Knie fallen nach innen.', F),
  lh('good-morning', 'Good Morning', [HINTEN, 'Unterer Rücken', 'Gesäß'], 'Leichte Stange auf dem oberen Rücken, Knie leicht gebeugt.', 'Schieb die Hüfte nach hinten, bis die Beinrückseite spannt, und richte dich wieder auf.', 'Zu viel Gewicht und ein runder Rücken.', F),
  lh('ausfallschritt-langhantel', 'Ausfallschritt mit Langhantel', [VORN, 'Gesäß'], 'Stange auf dem oberen Rücken, hüftbreiter Stand.', 'Mach einen Schritt nach hinten, senk das Knie Richtung Boden und drück dich vorn hoch.', 'Der Schritt ist zu kurz, sodass die vordere Ferse abhebt.', S),
  kh('goblet-squat', 'Goblet Squat', [VORN, 'Gesäß'], 'Eine Hantel senkrecht vor der Brust, Füße schulterbreit.', 'Geh zwischen die Knie tief, die Ellbogen zeigen nach unten, und steh wieder auf.', 'Der Oberkörper kippt nach vorn.'),
  kh('ausfallschritt-kurzhantel', 'Ausfallschritt rückwärts mit Kurzhanteln', [VORN, 'Gesäß'], 'Aufrechter Stand, Hanteln neben dem Körper.', 'Mach einen Schritt nach hinten, senk das hintere Knie ab und drück dich über die vordere Ferse hoch.', 'Du stößt dich mit dem hinteren Bein ab.', S),
  kh('step-up-kurzhantel', 'Aufsteiger mit Kurzhanteln', [VORN, 'Gesäß'], 'Ein Fuß ganz auf einer stabilen, höchstens kniehohen Bank.', 'Drück dich über das obere Bein hoch und senk dich langsam wieder ab.', 'Schwung aus dem unteren Bein.', S),
  kh('rumaenisches-kreuzheben-kurzhantel', 'Rumänisches Kreuzheben mit Kurzhanteln', [HINTEN, 'Gesäß', 'Unterer Rücken'], 'Hanteln vor den Oberschenkeln, Knie leicht gebeugt.', 'Schieb die Hüfte nach hinten und führ die Hanteln nah an den Beinen hinab. Dann Hüfte nach vorn.', 'Der Rücken wird rund, um tiefer zu kommen.'),
  kh('einbeiniges-kreuzheben-kurzhantel', 'Einbeiniges Kreuzheben mit Kurzhantel', [HINTEN, 'Gesäß'], 'Stand auf einem Bein, Hantel in der Hand gegenüber.', 'Kipp aus der Hüfte nach vorn, das freie Bein geht gestreckt nach hinten. Langsam zurück.', 'Die Hüfte dreht sich zur Seite auf.', { ...S, ...M }),
  kh('sumo-kniebeuge-kurzhantel', 'Sumo-Kniebeuge mit Kurzhantel', [INNEN, 'Gesäß', VORN], 'Breiter Stand, Zehen nach außen, Hantel hängt zwischen den Beinen.', 'Senk dich mit geradem Rücken ab, die Knie folgen den Zehen, und steh auf.', 'Die Knie kippen nach innen.'),
  u('kettlebell-swing', 'Kettlebell Swing', 'kurzhantel', 'Kettlebell', ['Gesäß', HINTEN, 'Unterer Rücken'], 75, ['Kettlebell eine Fußlänge vor dir, Hüfte nach hinten, Rücken gerade.', 'Schwing die Kugel zwischen die Beine und streck die Hüfte kräftig, bis sie auf Brusthöhe kommt.', 'Die Arme heben die Kugel, statt dass die Hüfte sie antreibt.'], M),
  ma('beinstrecker', 'Beinstrecker', [VORN], 'Knie auf Höhe der Drehachse, Polster knapp über dem Fuß.', 'Streck die Beine gleichmäßig, halt oben kurz und lass langsam nach.', 'Schwung und zu viel Gewicht belasten die Knie.'),
  ma('beinbeuger-liegend', 'Beinbeuger liegend', [HINTEN], 'Bauchlage, Knie knapp hinter der Polsterkante, Rolle über der Ferse.', 'Beug die Beine Richtung Gesäß und lass langsam nach.', 'Die Hüfte hebt vom Polster ab.'),
  ma('beinbeuger-sitzend', 'Beinbeuger sitzend', [HINTEN], 'Knie auf Höhe der Drehachse, Oberschenkel fixiert.', 'Zieh die Fersen nach unten und hinten, halt kurz und lass langsam nach.', 'Das Gewicht schnellt zurück.'),
  ma('hackenschmidt', 'Hackenschmidt-Kniebeuge', [VORN, 'Gesäß'], 'Rücken und Schultern am Polster, Füße schulterbreit auf der Platte.', 'Senk dich kontrolliert ab, so weit die Fersen unten bleiben, und drück dich hoch.', 'Die Knie werden oben hart durchgestreckt.', M),
  ma('adduktoren', 'Adduktorenmaschine', [INNEN], 'Aufrecht sitzen, Polster an der Innenseite der Knie.', 'Drück die Beine zusammen, halt kurz und lass langsam nach.', 'Zu weiter Start, der in der Leiste zieht.'),
  ma('abduktoren', 'Abduktorenmaschine', ['Gesäß'], 'Aufrecht sitzen, Polster an der Außenseite der Knie.', 'Drück die Knie nach außen, halt kurz und lass langsam nach.', 'Kurze, federnde Bewegungen.'),
  ma('wadenheben-sitzend', 'Wadenheben sitzend', ['Waden'], 'Fußballen auf der Kante, Polster auf den Oberschenkeln.', 'Senk die Fersen tief ab und heb sie so hoch wie möglich.', 'Unten federn statt die Dehnung zu nutzen.'),
  ma('wadenpresse', 'Waden an der Beinpresse', ['Waden'], 'Fußballen auf der unteren Kante der Platte, Knie fast gestreckt.', 'Drück die Platte nur mit den Füßen weg und lass langsam nach.', 'Die Füße rutschen, weil zu wenig Fläche aufliegt.'),
  ma('hueftstrecker-maschine', 'Hüftstrecker an der Maschine', ['Gesäß', HINTEN], 'Oberkörper abgestützt, Polster hinter dem Knie oder am Fuß.', 'Drück ein Bein nach hinten, bis die Hüfte gestreckt ist, und lass langsam nach.', 'Der untere Rücken geht ins Hohlkreuz.', S),
  ka('kabel-durchzug', 'Durchzug am Kabel', ['Gesäß', HINTEN], 'Rücken zum Kabelzug, Rolle unten, Seil zwischen den Beinen.', 'Schieb die Hüfte nach hinten und streck sie dann kräftig nach vorn.', 'Die Arme ziehen statt der Hüfte.'),
  ka('kabel-kickback', 'Beinrückführung am Kabel', ['Gesäß'], 'Schlaufe am Fußgelenk, Rolle unten, Hände am Gerüst.', 'Führ das Bein gestreckt nach hinten, halt kurz und komm langsam zurück.', 'Schwung aus dem Rücken.', S),
  ow('kniebeuge-ohne', 'Kniebeuge ohne Gewicht', [VORN, 'Gesäß'], 'Füße schulterbreit, Arme nach vorn gestreckt.', 'Setz dich nach hinten unten, so tief der Rücken stabil bleibt, und steh auf.', 'Die Fersen heben ab.'),
  ow('split-squat-ohne', 'Bulgarian Split Squat ohne Gewicht', [VORN, 'Gesäß'], 'Hinterer Fuß auf Stuhl oder Bettkante, vorderer Fuß weit vorn.', 'Senk das hintere Knie Richtung Boden, halt kurz und drück dich vorn hoch.', 'Der Stand ist zu kurz, sodass die vordere Ferse abhebt.', S),
  ow('ausfallschritt-rueckwaerts', 'Ausfallschritt rückwärts', [VORN, 'Gesäß'], 'Aufrechter Stand, Hände an der Hüfte.', 'Mach einen Schritt nach hinten, senk das Knie langsam ab und drück dich vorn hoch.', 'Das vordere Knie kippt nach innen.', S),
  ow('seitlicher-ausfallschritt', 'Seitlicher Ausfallschritt', [INNEN, 'Gesäß', VORN], 'Aufrechter Stand, Füße zusammen.', 'Mach einen weiten Schritt zur Seite, beug dieses Bein und lass das andere gestreckt. Zurück zur Mitte.', 'Die Ferse des gebeugten Beins hebt ab.', S),
  ow('wandsitz', 'Wandsitz', [VORN, 'Gesäß'], 'Rücken an der Wand, Füße etwa zwei Fußlängen davor.', 'Rutsch hinunter, bis es sich fordernd, aber schmerzfrei anfühlt, und halt.', 'Die Hände stützen auf den Oberschenkeln.', Z),
  ow('kreuzheben-einbeinig', 'Einbeiniges Kreuzheben ohne Gewicht', [HINTEN, 'Gesäß'], 'Stand auf einem Bein, Knie leicht gebeugt.', 'Kipp mit geradem Rücken nach vorn, das freie Bein geht nach hinten. Langsam aufrichten.', 'Die Hüfte dreht sich auf.', S),
  ow('beinbeuger-handtuch', 'Beinbeuger mit Handtuch', [HINTEN, 'Gesäß'], 'Rückenlage auf glattem Boden, Fersen auf einem Handtuch, Hüfte oben.', 'Schieb die Fersen langsam weg und zieh sie wieder heran, ohne die Hüfte abzulegen.', 'Die Hüfte sinkt beim Wegschieben ab.', M),
  ow('glute-bridge', 'Beckenheben', ['Gesäß', HINTEN], 'Rückenlage, Füße hüftbreit aufgestellt.', 'Heb die Hüfte, bis Oberkörper und Oberschenkel eine Linie bilden, und halt kurz.', 'Der untere Rücken überstreckt.'),
  ow('hueftheben-einbeinig', 'Hüftheben einbeinig', ['Gesäß', HINTEN], 'Rückenlage oder Schultern auf der Bettkante, ein Fuß aufgestellt.', 'Heb die Hüfte über ein Bein, halt oben kurz und senk langsam ab.', 'Das Becken kippt zur freien Seite.', S),
  ow('seitliches-beinheben', 'Seitliches Beinheben', ['Gesäß'], 'Seitlage, Beine gestreckt übereinander.', 'Heb das obere Bein leicht nach hinten versetzt an und senk es langsam.', 'Die Hüfte rollt nach hinten.', S),
  ow('wadenheben-einbeinig', 'Wadenheben einbeinig', ['Waden'], 'Fußballen auf einer Stufe, eine Hand hält sich fest.', 'Senk die Ferse tief ab und heb sie so hoch wie möglich.', 'Zu schnelle, halbe Bewegungen.', S),
  ba('seitgang-band', 'Seitgang mit Band', ['Gesäß'], 'Band um die Knie, leichte Hocke, Füße hüftbreit.', 'Geh mit kleinen Schritten zur Seite, das Band bleibt immer gespannt.', 'Die Knie geben dem Band nach.', S),
];

const RUECKEN = [
  lh('rudern-langhantel', 'Rudern mit Langhantel', ['Oberer Rücken', 'Latissimus', 'Bizeps', 'Unterer Rücken'], 'Oberkörper mit geradem Rücken weit nach vorn gebeugt, Stange hängt.', 'Zieh die Stange zum Bauchnabel und senk sie kontrolliert ab.', 'Der Oberkörper richtet sich mit Schwung auf.'),
  kh('rudern-kurzhantel', 'Rudern einarmig mit Kurzhantel', ['Latissimus', 'Oberer Rücken', 'Bizeps'], 'Knie und Hand auf der Bank, Rücken gerade, Hantel hängt.', 'Zieh den Ellbogen nah am Körper zur Hüfte und lass langsam nach.', 'Der Oberkörper dreht sich mit.', S),
  kh('rudern-bank-kurzhantel', 'Rudern auf der Schrägbank', ['Oberer Rücken', 'Latissimus', 'Hintere Schulter'], 'Bauch auf der schrägen Bank, Hanteln hängen.', 'Zieh die Ellbogen nach hinten und führ die Schulterblätter zusammen.', 'Die Brust hebt von der Bank ab.'),
  kh('reverse-fly-kurzhantel', 'Reverse Fly mit Kurzhanteln', ['Hintere Schulter', 'Oberer Rücken'], 'Oberkörper weit vorgebeugt oder auf der Schrägbank, Arme leicht gebeugt.', 'Heb die Hanteln seitlich bis auf Schulterhöhe und senk sie langsam.', 'Schwung aus dem Rücken.'),
  kh('shrugs-kurzhantel', 'Schulterheben', ['Nacken', 'Oberer Rücken'], 'Aufrechter Stand, Hanteln neben dem Körper.', 'Zieh die Schultern gerade nach oben, halt kurz und senk sie langsam.', 'Die Schultern kreisen.'),
  ka('latzug-eng', 'Latzug mit engem Griff', ['Latissimus', 'Oberer Rücken', 'Bizeps'], 'Enger Griff, Handflächen zueinander, Oberschenkel fixiert.', 'Zieh den Griff zur oberen Brust, die Ellbogen gehen nach unten.', 'Der Oberkörper lehnt sich weit zurück.', { abstufungKg: 5 }),
  ka('latzug-untergriff', 'Latzug im Untergriff', ['Latissimus', 'Bizeps'], 'Schulterbreiter Griff, Handflächen zu dir.', 'Zieh die Stange zur oberen Brust und lass langsam nach.', 'Die Schultern rollen unten nach vorn.', { abstufungKg: 5 }),
  ka('ueberzug-kabel', 'Überzug am Kabel', ['Latissimus'], 'Rolle oben, Arme fast gestreckt, Oberkörper leicht vorgebeugt.', 'Führ die Stange im Bogen zu den Oberschenkeln und langsam zurück.', 'Die Ellbogen beugen sich, sodass der Trizeps arbeitet.'),
  ka('rudern-kabel-einarmig', 'Kabelrudern einarmig', ['Latissimus', 'Oberer Rücken', 'Bizeps'], 'Aufrecht sitzen oder stehen, ein Griff, Rumpf fest.', 'Zieh den Ellbogen nah am Körper nach hinten und lass langsam nach.', 'Der Rumpf dreht sich mit.', S),
  ma('t-bar-rudern', 'T-Bar-Rudern', ['Oberer Rücken', 'Latissimus', 'Bizeps'], 'Brust am Polster oder Rücken gerade vorgebeugt, Arme gestreckt.', 'Zieh den Griff zum Körper und führ die Schulterblätter zusammen.', 'Ruckartiges Anheben.', M),
  ks('klimmzug', 'Klimmzug', ['Latissimus', 'Oberer Rücken', 'Bizeps'], 'Griff etwas breiter als die Schultern, Handflächen nach vorn.', 'Zieh dich hoch, bis das Kinn über der Stange ist, und lass dich langsam ab.', 'Schwung aus den Beinen.', F),
  ks('klimmzug-untergriff', 'Klimmzug im Untergriff', ['Latissimus', 'Bizeps'], 'Schulterbreiter Griff, Handflächen zu dir.', 'Zieh dich hoch, bis das Kinn über der Stange ist, und lass dich langsam ab.', 'Halbe Wiederholungen ohne gestreckte Arme.', M),
  ks('umgekehrtes-rudern', 'Umgekehrtes Rudern', ['Oberer Rücken', 'Latissimus', 'Bizeps'], 'Du hängst gestreckt unter einer hüfthohen, festen Stange.', 'Zieh die Brust zur Stange, der Körper bleibt gerade.', 'Die Hüfte hängt durch.'),
  ow('latziehen-bauchlage', 'Latziehen in Bauchlage', ['Latissimus', 'Oberer Rücken'], 'Bauchlage, Arme nach vorn gestreckt, Brust leicht angehoben.', 'Zieh die Ellbogen kräftig zu den Rippen, als würdest du eine Stange ziehen, und streck die Arme wieder.', 'Der Nacken überstreckt.'),
  rs('rudern-rucksack', 'Rudern mit gepacktem Rucksack', ['Oberer Rücken', 'Latissimus', 'Bizeps'], 'Oberkörper mit geradem Rücken vorgebeugt, Rucksack in beiden Händen.', 'Zieh ihn zum Bauch, halt kurz und senk ihn langsam ab.', 'Der Rücken wird rund.'),
  ow('ytw-heben', 'Y-T-W-Heben in Bauchlage', ['Hintere Schulter', 'Oberer Rücken'], 'Bauchlage, Stirn auf einem Handtuch, Daumen nach oben.', 'Heb die Arme nacheinander als Y, T und W an. Alle drei zusammen sind eine Wiederholung.', 'Die Schultern ziehen zu den Ohren.'),
  ow('reverse-snow-angels', 'Reverse Snow Angels', ['Hintere Schulter', 'Oberer Rücken', 'Latissimus'], 'Bauchlage, Arme neben dem Körper knapp über dem Boden.', 'Führ die gestreckten Arme im Bogen bis über den Kopf und zurück.', 'Die Hände legen zwischendurch ab.'),
  ow('superman', 'Superman', ['Unterer Rücken', 'Gesäß'], 'Bauchlage, Arme nach vorn gestreckt.', 'Heb Arme und Beine leicht an, halt zwei Sekunden und senk sie ab.', 'Zu hohes Anheben mit Druck im unteren Rücken.'),
  ow('bird-dog', 'Bird Dog', ['Unterer Rücken', 'Gesäß', 'Bauch'], 'Vierfüßlerstand, Rücken gerade.', 'Streck einen Arm und das gegenüberliegende Bein aus, halt kurz und wechsle.', 'Das Becken kippt zur Seite.', S),
  ba('band-auseinanderziehen', 'Band auseinanderziehen', ['Hintere Schulter', 'Oberer Rücken'], 'Band schulterbreit auf Brusthöhe, Arme fast gestreckt.', 'Zieh das Band auseinander, bis es die Brust berührt, und lass langsam nach.', 'Die Schultern ziehen hoch.'),
];

const BRUST_SCHULTERN = [
  lh('bankdruecken', 'Bankdrücken', ['Brust', 'Trizeps', 'Schultern'], 'Schulterblätter zusammen, Füße fest am Boden, Griff etwas breiter als die Schultern.', 'Senk die Stange kontrolliert zur unteren Brust und drück sie hoch.', 'Die Ellbogen stehen im rechten Winkel ab. Trainier schwere Sätze mit Ablage oder Hilfe.'),
  lh('schraegbankdruecken-langhantel', 'Schrägbankdrücken Langhantel', ['Brust', 'Schultern', 'Trizeps'], 'Bank auf etwa 30 Grad, Schulterblätter zusammen.', 'Senk die Stange zur oberen Brust und drück sie hoch.', 'Die Bank steht zu steil, sodass vor allem die Schultern arbeiten.'),
  kh('bankdruecken-kurzhantel', 'Bankdrücken Kurzhantel', ['Brust', 'Trizeps', 'Schultern'], 'Rückenlage, Hanteln neben der Brust, Schulterblätter zusammen.', 'Drück die Hanteln über die Brust und senk sie langsam ab.', 'Die Hanteln schlagen oben aneinander und die Spannung geht verloren.'),
  kh('fliegende-kurzhantel', 'Fliegende mit Kurzhanteln', ['Brust'], 'Rückenlage, Hanteln über der Brust, Ellbogen leicht gebeugt.', 'Senk die Arme im weiten Bogen, bis die Brust spannt, und führ sie zusammen.', 'Zu tief und zu schwer, das belastet die Schultern.', M),
  ma('brustpresse', 'Brustpresse', ['Brust', 'Trizeps', 'Schultern'], 'Griffe auf Höhe der mittleren Brust, Rücken am Polster.', 'Drück die Griffe nach vorn und lass langsam nach.', 'Die Schultern wandern nach vorn.'),
  ma('butterfly', 'Butterfly', ['Brust'], 'Rücken am Polster, Griffe auf Brusthöhe, Ellbogen leicht gebeugt.', 'Führ die Arme vor der Brust zusammen, halt kurz und öffne langsam.', 'Zu weites Öffnen mit Zug in der Schulter.'),
  ka('fliegende-kabel', 'Fliegende am Kabel', ['Brust'], 'Rollen auf Schulterhöhe, ein Schritt nach vorn, Arme leicht gebeugt.', 'Führ die Hände im Bogen vor der Brust zusammen und öffne langsam.', 'Aus der Bewegung wird ein Drücken.'),
  u('dips', 'Dips', 'ohne', 'Dip-Barren', ['Brust', 'Trizeps', 'Schultern'], 90, ['Stütz am Barren, Schultern tief, Oberkörper leicht nach vorn.', 'Senk dich ab, bis die Oberarme etwa waagerecht sind, und drück dich hoch.', 'Zu tiefes Absenken mit Schmerz vorn in der Schulter.'], { art: 'koerpergewicht', ...F }),
  ow('liegestuetz', 'Liegestütze', ['Brust', 'Trizeps', 'Schultern', 'Bauch'], 'Hände etwas breiter als die Schultern, Körper bildet eine Linie.', 'Senk die Brust bis knapp über den Boden und drück dich hoch.', 'Die Hüfte hängt durch.'),
  ow('liegestuetz-erhoeht', 'Liegestütze mit erhöhten Händen', ['Brust', 'Trizeps', 'Schultern'], 'Hände auf Tisch- oder Bettkante, Körper gerade.', 'Senk die Brust zur Kante und drück dich hoch.', 'Der Kopf geht voraus statt der Brust.'),
  ow('liegestuetz-fuesse-hoch', 'Liegestütze mit erhöhten Füßen', ['Brust', 'Schultern', 'Trizeps'], 'Füße auf einem stabilen Stuhl, Hände am Boden.', 'Senk die Brust kontrolliert ab und drück dich hoch.', 'Der untere Rücken fällt ins Hohlkreuz.', M),
  lh('schulterdruecken-langhantel', 'Schulterdrücken Langhantel', ['Schultern', 'Trizeps'], 'Stand hüftbreit, Stange auf der oberen Brust, Gesäß angespannt.', 'Drück die Stange nah am Gesicht vorbei über den Kopf und senk sie langsam.', 'Starkes Hohlkreuz.'),
  ma('schulterpresse', 'Schulterpresse', ['Schultern', 'Trizeps'], 'Griffe auf Schulterhöhe, Rücken am Polster.', 'Drück die Griffe nach oben und lass langsam nach.', 'Der Rücken löst sich vom Polster.'),
  kh('arnold-press', 'Arnold Press', ['Schultern', 'Trizeps'], 'Hanteln vor den Schultern, Handflächen zu dir.', 'Dreh die Hände beim Hochdrücken nach vorn und beim Senken zurück.', 'Zu schnelles Drehen mit Schwung.', M),
  kh('seitheben-kurzhantel', 'Seitheben', ['Schultern'], 'Aufrechter Stand, Hanteln neben dem Körper, Ellbogen leicht gebeugt.', 'Heb die Arme seitlich bis auf Schulterhöhe und senk sie langsam.', 'Schwung holen oder die Schultern hochziehen.'),
  ka('seitheben-kabel', 'Seitheben am Kabel', ['Schultern'], 'Rolle unten, seitlich zum Gerät, Griff in der äußeren Hand.', 'Heb den Arm bis auf Schulterhöhe und senk ihn langsam.', 'Der Oberkörper lehnt sich weg.', { ...S, abstufungKg: 1.25 }),
  ka('aussenrotation-kabel', 'Außenrotation am Kabel', ['Hintere Schulter'], 'Rolle auf Ellbogenhöhe, Ellbogen am Körper im rechten Winkel.', 'Dreh den Unterarm nach außen und komm langsam zurück.', 'Zu viel Gewicht, sodass sich der Ellbogen löst.', { ...S, abstufungKg: 1.25 }),
  ow('pike-liegestuetz', 'Pike-Liegestütze', ['Schultern', 'Trizeps'], 'Hände und Füße am Boden, Hüfte hoch wie ein umgedrehtes V.', 'Senk den Kopf zwischen die Hände und drück dich hoch.', 'Die Hüfte sinkt und es wird ein normaler Liegestütz.', M),
  rs('schulterdruecken-rucksack', 'Schulterdrücken mit Rucksack', ['Schultern', 'Trizeps'], 'Aufrechter Stand, gepackter Rucksack auf Schulterhöhe.', 'Drück ihn über den Kopf und senk ihn langsam.', 'Starkes Hohlkreuz beim Drücken.'),
];

const ARME = [
  lh('curls-langhantel', 'Bizepscurls mit Langhantel', ['Bizeps', 'Unterarme'], 'Aufrechter Stand, schulterbreiter Griff, Ellbogen am Körper.', 'Beug die Arme und senk die Stange langsam wieder ab.', 'Der Oberkörper schwingt mit.', { niveau: 'anfang' }),
  kh('curls-kurzhantel', 'Bizepscurls mit Kurzhanteln', ['Bizeps', 'Unterarme'], 'Aufrechter Stand, Handflächen nach vorn.', 'Beug beide Arme und senk sie langsam ganz ab.', 'Die Ellbogen wandern nach vorn.'),
  kh('curls-schraegbank', 'Bizepscurls auf der Schrägbank', ['Bizeps'], 'Rücken an der schrägen Bank, Arme hängen senkrecht.', 'Beug die Arme, ohne die Oberarme zu bewegen, und senk langsam ab.', 'Die Schultern rollen nach vorn.', M),
  kh('hammercurls', 'Hammercurls', ['Bizeps', 'Unterarme'], 'Aufrechter Stand, Handflächen zueinander.', 'Beug die Arme, die Daumen zeigen nach oben, und senk langsam ab.', 'Schwung aus der Hüfte.'),
  ma('curls-maschine', 'Bizepsmaschine', ['Bizeps'], 'Oberarme liegen voll auf dem Polster, Ellbogen auf Höhe der Drehachse.', 'Beug die Arme und lass langsam bis fast zur Streckung nach.', 'Die Arme schnellen unten durch.'),
  lh('enges-bankdruecken', 'Enges Bankdrücken', ['Trizeps', 'Brust', 'Schultern'], 'Rückenlage, Griff schulterbreit, Ellbogen nah am Körper.', 'Senk die Stange zur unteren Brust und drück sie hoch.', 'Zu enger Griff, der die Handgelenke belastet.'),
  ka('trizeps-ueberkopf-kabel', 'Trizeps über Kopf am Kabel', ['Trizeps'], 'Rücken zum Gerät, Seil hinter dem Kopf, Ellbogen nach vorn.', 'Streck die Arme nach vorn oben und lass langsam nach.', 'Die Ellbogen gehen auseinander.'),
  kh('stirndruecken-kurzhantel', 'Stirndrücken mit Kurzhanteln', ['Trizeps'], 'Rückenlage, Hanteln über der Brust, Handflächen zueinander.', 'Beug nur die Ellbogen, bis die Hanteln neben dem Kopf sind, und streck die Arme.', 'Die Oberarme bewegen sich mit.', M),
  ma('dipmaschine', 'Dipmaschine', ['Trizeps', 'Brust'], 'Aufrecht sitzen, Ellbogen nah am Körper.', 'Drück die Griffe nach unten, bis die Arme fast gestreckt sind.', 'Die Schultern ziehen hoch.'),
  ow('enge-liegestuetz', 'Enge Liegestütze', ['Trizeps', 'Brust', 'Schultern'], 'Hände schulterbreit oder etwas enger, Körper gerade.', 'Senk dich ab, die Ellbogen bleiben am Körper, und drück dich hoch.', 'Die Ellbogen gehen zur Seite.', M),
  rs('bizeps-rucksack', 'Bizepscurls mit Rucksack', ['Bizeps', 'Unterarme'], 'Aufrechter Stand, gepackter Rucksack in beiden Händen am Griff.', 'Beug die Arme und senk den Rucksack langsam ab.', 'Der Oberkörper schwingt mit.'),
  kh('handgelenkbeugen', 'Handgelenkbeugen', ['Unterarme'], 'Unterarme auf den Oberschenkeln, Handflächen nach oben.', 'Beug nur die Handgelenke nach oben und senk sie langsam.', 'Die Unterarme heben ab.'),
  ks('aushaengen', 'Aushängen an der Stange', ['Unterarme', 'Latissimus'], 'Schulterbreiter Griff, Arme gestreckt.', 'Häng ruhig, zieh die Schultern leicht nach unten und atme weiter.', 'Du springst ab, statt die Füße abzusetzen.', Z),
  rs('rucksack-halten', 'Rucksack halten', ['Unterarme', 'Nacken'], 'Aufrechter Stand, schwerer Rucksack am Griff in einer Hand.', 'Halt ihn mit geradem Oberkörper, ohne dich zur Seite zu neigen.', 'Die Schulter zieht zum Ohr.', { ...Z, ...S }),
];

const RUMPF = [
  ow('crunch', 'Crunch', ['Bauch'], 'Rückenlage, Füße aufgestellt, Hände an den Schläfen.', 'Roll die Schultern vom Boden auf und senk sie langsam.', 'Die Hände ziehen am Kopf.'),
  ow('beinheben-liegend', 'Beinheben liegend', ['Bauch', 'Hüftbeuger'], 'Rückenlage, Beine gestreckt, unterer Rücken am Boden.', 'Heb die Beine bis zur Senkrechten und senk sie nur so weit, wie der Rücken unten bleibt.', 'Der untere Rücken hebt ab.', M),
  ow('hollow-hold', 'Hollow Hold', ['Bauch'], 'Rückenlage, Arme und Beine gestreckt.', 'Heb Schultern und Beine leicht an, der untere Rücken drückt in den Boden. Halten.', 'Hohlkreuz, weil die Beine zu tief sind.', { ...Z, ...M }),
  ow('fahrrad-crunch', 'Fahrrad-Crunch', ['Bauch', 'Seitlicher Rumpf'], 'Rückenlage, Hände an den Schläfen, Beine angehoben.', 'Führ langsam Ellbogen und gegenüberliegendes Knie zueinander und wechsle.', 'Hastiges Treten ohne Drehung.', S),
  ow('schwebender-vierfuessler', 'Schwebender Vierfüßler', ['Bauch', 'Schultern', VORN], 'Vierfüßlerstand, Zehen aufgestellt.', 'Heb die Knie eine Handbreit vom Boden ab und halt mit geradem Rücken.', 'Der Rücken wird rund.', Z),
  ow('seitstuetz-hueftheben', 'Seitstütz mit Hüftheben', ['Seitlicher Rumpf', 'Gesäß'], 'Seitstütz auf dem Unterarm, Beine gestreckt.', 'Senk die Hüfte fast bis zum Boden und heb sie wieder an.', 'Die Hüfte kippt nach hinten.', { ...S, ...M }),
  ks('beinheben-haengend', 'Beinheben im Hang', ['Bauch', 'Hüftbeuger', 'Unterarme'], 'Hang an der Stange, Schultern aktiv.', 'Zieh die Knie oder gestreckten Beine nach oben und senk sie langsam.', 'Der ganze Körper schaukelt.', F),
  ka('crunch-kabel', 'Crunch am Kabel', ['Bauch'], 'Kniend, Seil neben dem Kopf, Rolle oben.', 'Roll den Oberkörper ein, die Hüfte bleibt ruhig, und komm langsam zurück.', 'Die Hüfte beugt sich statt des Rumpfs.'),
  ka('pallof-press', 'Pallof Press', ['Seitlicher Rumpf', 'Bauch'], 'Seitlich zum Kabelzug, Griff vor der Brust, Füße schulterbreit.', 'Drück den Griff gerade nach vorn, halt kurz gegen den Zug und komm zurück.', 'Der Oberkörper dreht zum Gerät.', S),
  ka('holzhacker', 'Holzhacker am Kabel', ['Seitlicher Rumpf', 'Bauch', 'Schultern'], 'Rolle oben, seitlich zum Gerät, beide Hände am Griff.', 'Zieh den Griff diagonal zur gegenüberliegenden Hüfte und komm langsam zurück.', 'Nur die Arme ziehen.', S),
  ma('bauchmaschine', 'Bauchmaschine', ['Bauch'], 'Rücken am Polster, Griffe oder Polster vor der Brust.', 'Roll den Oberkörper ein und lass langsam nach.', 'Die Arme ziehen das Gewicht.'),
  ma('rumpfrotation-maschine', 'Rumpfdrehen an der Maschine', ['Seitlicher Rumpf'], 'Aufrecht sitzen, Becken fixiert.', 'Dreh den Oberkörper langsam und kontrolliert zur Seite und zurück.', 'Schwung in der Drehung, das belastet den Rücken.', S),
];

const DEHNEN = [
  de('dehnen-hueftbeuger', 'Hüftbeuger dehnen', ['Hüftbeuger', VORN], 'Kniestand, ein Fuß vorn aufgestellt, weiches Polster unter dem Knie.', 'Spann das Gesäß an und schieb die Hüfte nach vorn, bis es vorn an der Hüfte zieht.', 'Hohlkreuz statt gestreckter Hüfte.', S),
  de('dehnen-beinrueckseite', 'Beinrückseite dehnen', [HINTEN], 'Rückenlage, ein Bein gestreckt nach oben, Hände oder Handtuch hinter dem Oberschenkel.', 'Zieh das Bein heran, bis es spannt, und atme ruhig.', 'Wippen in der Dehnung.', S),
  de('dehnen-oberschenkel', 'Oberschenkel vorn dehnen', [VORN, 'Hüftbeuger'], 'Stand auf einem Bein, eine Hand hält sich fest.', 'Zieh die Ferse zum Gesäß, die Knie bleiben nebeneinander.', 'Zug im Knie. Dann lass etwas nach.', S),
  de('dehnen-waden', 'Waden dehnen', ['Waden'], 'Hände an der Wand, ein Bein gestreckt nach hinten.', 'Drück die hintere Ferse in den Boden, bis die Wade zieht.', 'Der hintere Fuß dreht nach außen.', S),
  de('dehnen-gesaess', 'Gesäß dehnen', ['Gesäß'], 'Rückenlage, ein Fußgelenk auf dem anderen Knie.', 'Zieh den unteren Oberschenkel zu dir heran.', 'Der Kopf hebt ab und der Nacken verspannt.', S),
  de('dehnen-schmetterling', 'Innenseite der Oberschenkel dehnen', [INNEN], 'Aufrecht sitzen, Fußsohlen aneinander.', 'Lass die Knie nach außen sinken und lehn dich mit geradem Rücken leicht vor.', 'Die Hände drücken die Knie nach unten.'),
  de('dehnen-brust', 'Brust dehnen', ['Brust', 'Schultern'], 'Unterarm am Türrahmen, Ellbogen auf Schulterhöhe.', 'Dreh den Oberkörper langsam weg, bis die Brust zieht.', 'Die Schulter schiebt sich nach vorn.', S),
  de('dehnen-latissimus', 'Seitlichen Rücken dehnen', ['Latissimus'], 'Kniestand, Arme weit nach vorn auf den Boden.', 'Setz das Gesäß zu den Fersen und wander mit den Händen zu einer Seite.', 'Die Schultern verkrampfen.', S),
  de('dehnen-nacken', 'Nacken dehnen', ['Nacken'], 'Aufrecht sitzen, Schultern tief.', 'Neig den Kopf zur Seite, der gegenüberliegende Arm zieht nach unten.', 'Die Hand zieht kräftig am Kopf.', S),
  de('dehnen-drehung', 'Liegende Drehung', ['Unterer Rücken', 'Gesäß'], 'Rückenlage, Arme zur Seite, Knie angewinkelt.', 'Lass beide Knie zu einer Seite sinken, die Schultern bleiben am Boden.', 'Die Schulter hebt ab.', S),
];

const MOBILITAET = [
  mo('katze-kuh', 'Katze und Kuh', ['Oberer Rücken', 'Unterer Rücken'], 'Vierfüßlerstand, Hände unter den Schultern.', 'Mach den Rücken langsam rund und dann lang, im Rhythmus deines Atems.', 'Die Bewegung kommt nur aus dem Nacken.'),
  mo('bws-drehung', 'Brustwirbelsäule drehen', ['Oberer Rücken'], 'Vierfüßlerstand, eine Hand am Hinterkopf.', 'Führ den Ellbogen unter den Körper und öffne ihn dann weit nach oben.', 'Die Hüfte dreht mit.', S),
  mo('offenes-buch', 'Offenes Buch', ['Oberer Rücken', 'Brust'], 'Seitlage, Knie angewinkelt, Arme nach vorn gestreckt.', 'Führ den oberen Arm im Bogen auf die andere Seite, der Blick folgt der Hand.', 'Die Knie heben ab.', S),
  mo('wandengel', 'Wandengel', ['Oberer Rücken', 'Schultern'], 'Rücken, Kopf und Arme an der Wand, Ellbogen im rechten Winkel.', 'Schieb die Arme an der Wand nach oben und zurück.', 'Der untere Rücken löst sich weit von der Wand.'),
  mo('huefte-90-90', 'Hüftdrehung im 90-90-Sitz', ['Hüftbeuger', 'Gesäß'], 'Sitz mit beiden Knien im rechten Winkel zur selben Seite.', 'Dreh die Knie langsam auf die andere Seite, die Hände stützen hinten.', 'Schnelles Kippen ohne Kontrolle.', S),
  mo('sprunggelenk-wand', 'Sprunggelenk an der Wand', ['Waden'], 'Ein Fuß eine Handbreit vor der Wand.', 'Schieb das Knie über die Zehen zur Wand, die Ferse bleibt unten.', 'Die Ferse hebt ab.', S),
  mo('beinpendel', 'Beinpendel', ['Hüftbeuger', HINTEN], 'Seitlich zur Wand, eine Hand stützt.', 'Schwing ein Bein locker vor und zurück.', 'Der Rücken schwingt mit.', S),
  mo('schulterkreisen', 'Schulterkreisen', ['Schultern', 'Nacken'], 'Aufrechter Stand, Arme locker.', 'Kreis die Schultern groß und langsam nach hinten.', 'Kleine, hastige Kreise.'),
];

const AUSDAUER = [
  ag('fahrrad', 'Fahrradergometer', [KREIS, VORN], 'Sattel so hoch, dass das Knie unten leicht gebeugt bleibt.', 'Tritt gleichmäßig und so locker, dass du noch sprechen kannst.', 'Der Sattel steht zu tief, das belastet die Knie.'),
  ag('crosstrainer', 'Crosstrainer', [KREIS, VORN, 'Gesäß'], 'Ganze Füße auf den Platten, Oberkörper aufrecht.', 'Beweg Arme und Beine gleichmäßig in ruhigem Rhythmus.', 'Du stützt dich auf die Griffe.'),
  ag('rudergeraet', 'Rudergerät', [KREIS, 'Oberer Rücken', VORN], 'Füße fixiert, Arme gestreckt, Rücken gerade.', 'Drück erst mit den Beinen, lehn dich leicht zurück und zieh dann die Arme. Zurück in umgekehrter Reihenfolge.', 'Die Arme ziehen zu früh.', M),
  ag('laufband-steigung', 'Gehen mit Steigung', [KREIS, 'Waden', 'Gesäß'], 'Laufband mit 5 bis 12 % Steigung, zügiges Gehtempo.', 'Geh aufrecht mit großen, ruhigen Schritten.', 'Du hältst dich dauerhaft fest.'),
  ag('stepper', 'Treppensteiger', [KREIS, 'Gesäß', VORN], 'Aufrechter Stand, ganze Füße auf den Stufen.', 'Steig gleichmäßig, die Hände liegen nur leicht auf.', 'Kurze Schritte auf den Zehenspitzen.'),
  ao('hampelmann', 'Hampelmann', [KREIS, 'Waden'], 'Aufrechter Stand, Arme am Körper.', 'Spring in die Grätsche, die Arme gehen über den Kopf, und zurück.', 'Harte Landung mit gestreckten Knien. Bei Knieschmerzen weglassen.'),
  ao('mountain-climbers', 'Mountain Climbers', [KREIS, 'Bauch', 'Hüftbeuger'], 'Liegestützposition, Hände unter den Schultern.', 'Zieh die Knie abwechselnd zügig zur Brust, die Hüfte bleibt ruhig.', 'Die Hüfte wandert nach oben.'),
  ao('schattenboxen', 'Schattenboxen', [KREIS, 'Schultern'], 'Leicht versetzter Stand, Fäuste am Kinn.', 'Schlag locker und schnell in die Luft und bleib auf den Füßen beweglich.', 'Die Ellbogen werden hart durchgestreckt.'),
];

/** Ohne Geräte unterwegs: zuerst die feste Zuordnung aus dem Konzept, sonst nach Hauptmuskel. */
const UNTERWEGS: Record<string, string> = {
  kniebeuge: 'split-squat-ohne', 'bulgarian-split-squat': 'split-squat-ohne', beinpresse: 'ausfallschritt-rueckwaerts',
  'face-pulls': 'ytw-heben', beinstrecker: 'wandsitz', 'goblet-squat': 'kniebeuge-ohne', 'beinbeuger-liegend': 'beinbeuger-handtuch', 'beinbeuger-sitzend': 'beinbeuger-handtuch',
  abduktoren: 'seitliches-beinheben', 'seitgang-band': 'seitliches-beinheben', schulterpresse: 'schulterdruecken-rucksack', 'crunch-kabel': 'crunch', bauchmaschine: 'crunch', 'beinheben-haengend': 'beinheben-liegend',
};
const JE_MUSKEL: Record<string, string> = {
  [VORN]: 'ausfallschritt-rueckwaerts', [HINTEN]: 'kreuzheben-einbeinig', [INNEN]: 'seitlicher-ausfallschritt', 'Gesäß': 'hueftheben-einbeinig', Waden: 'wadenheben-einbeinig',
  Latissimus: 'latziehen-bauchlage', 'Oberer Rücken': 'rudern-rucksack', 'Hintere Schulter': 'reverse-snow-angels', 'Unterer Rücken': 'superman', Nacken: 'rucksack-halten',
  Brust: 'liegestuetz', Schultern: 'pike-liegestuetz', Bizeps: 'bizeps-rucksack', Trizeps: 'enge-liegestuetz', Unterarme: 'rucksack-halten',
  Bauch: 'unterarmstuetz', 'Seitlicher Rumpf': 'seitstuetz', [KREIS]: 'schattenboxen',
};
export const ohneGeraete = (x: Pick<Uebung, 'equipment'>) => x.equipment.every((e) => e === 'Ohne Geräte' || e === 'Rucksack');

/** Alle Übungen der App. */
export const UEBUNGEN: Uebung[] = [...STARTUEBUNGEN, ...BEINE, ...RUECKEN, ...BRUST_SCHULTERN, ...ARME, ...RUMPF, ...DEHNEN, ...MOBILITAET, ...AUSDAUER]
  .map((x) => (ohneGeraete(x) ? x : { ...x, alternativeUnterwegsId: UNTERWEGS[x.id] ?? JE_MUSKEL[x.muskelgruppen[0]!]! }));

/** Gebräuchliche andere Namen, damit die Suche sie findet. */
export const ANDERE_NAMEN: Record<string, string> = {
  kniebeuge: 'back squat', frontkniebeuge: 'front squat', kreuzheben: 'deadlift', 'rumaenisches-kreuzheben': 'romanian deadlift rdl', bankdruecken: 'bench press', beinpresse: 'leg press',
  beinstrecker: 'leg extension', 'beinbeuger-liegend': 'leg curl', 'beinbeuger-sitzend': 'leg curl', wadenheben: 'calf raise', unterarmstuetz: 'plank', seitstuetz: 'side plank', latzug: 'lat pulldown',
  klimmzug: 'pull up', 'klimmzug-untergriff': 'chin up', kabelrudern: 'cable row', 'rudern-langhantel': 'barbell row', liegestuetz: 'push up', 'seitheben-kurzhantel': 'lateral raise', hueftheben: 'hip thrust',
  'glute-bridge': 'glute bridge', rueckenstrecker: 'back extension hyperextension', 'schulterdruecken-langhantel': 'overhead press', 'stirndruecken-kurzhantel': 'skull crusher', 'shrugs-kurzhantel': 'shrugs',
  'schraegbankdruecken-kurzhantel': 'incline bench', 'fliegende-kabel': 'cable fly crossover', 'umgekehrtes-rudern': 'inverted row', aushaengen: 'dead hang', fahrrad: 'bike', holzhacker: 'woodchopper',
  'ausfallschritt-rueckwaerts': 'lunge', 'ausfallschritt-kurzhantel': 'lunge', 'ausfallschritt-langhantel': 'lunge', 'step-up-kurzhantel': 'step up', 'trizeps-kabel': 'pushdown',
};
