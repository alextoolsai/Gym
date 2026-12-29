import { AUSGANGSLAUF, BEINE_SCHWER, KRAFT, LAUFNAME, leichtereSaetze } from '../daten/plan';
import type { Lauf, LaufVorgabe, Plan, Planeinheit, Planwunsch, Uebung, UebungsVorgabe } from '../db/typen';
import { riegel } from './ausdauer';
import { plusTage, tageZwischen } from './datum';
import { schwereBeine } from './planung';
import { SCHWELLEN } from './schwellen';
import { geschaetzteMinuten } from './training';

export const HAUPTZIELE: Record<Planwunsch['haupt'], [string, string]> = {
  'ruecken-beine': ['Gerader Rücken und starke Beine', 'Rücken und Beine im Wechsel, dazu Ganzkörper'],
  ruecken: ['Gerader Rücken', 'Zwei Rückentage, viel hintere Schulter und Rumpf'],
  beine: ['Starke Beine', 'Ein schwerer und ein moderater Beintag'],
  oberkoerper: ['Starker Oberkörper', 'Brust, Schultern, Rücken und Arme'],
  muskelaufbau: ['Muskelaufbau am ganzen Körper', 'Alle Bereiche gleichmäßig, mehr Sätze'],
};
export const NEBENZIELE: Record<Planwunsch['neben'][number], string> = {
  laufleistung: 'Laufleistung', beweglichkeit: 'Beweglichkeit', schultern: 'Runde Schultern', ausdauer: 'Ausdauer', muskelaufbau: 'Muskelaufbau',
};
export const LAUFZEITEN: [number, string][] = [[4, '1'], [8, '2'], [12, '3'], [26, '6']];
export const MINUTEN = [30, 45, 60, 75];
export const TAGE_GRENZEN = { kraft: [2, 5], lauf: [0, 2] } as const;
export const STANDARDWUNSCH: Planwunsch = { haupt: 'ruecken-beine', neben: [], wochen: 12, krafttage: [0, 1, 4], lauftage: [6], minuten: 45 };

const v = (uebungId: string, saetze: number, von: number, bis = von): UebungsVorgabe => ({ uebungId, saetze, von, bis });
const [RUECKEN, BEINE, ARME, GANZ] = KRAFT.map((k) => k.uebungen) as [UebungsVorgabe[], UebungsVorgabe[], UebungsVorgabe[], UebungsVorgabe[]];
/** Wichtigstes zuerst. Reicht die Zeit nicht, fallen Übungen von hinten weg. */
const BAUSTEINE: Record<string, { titel: string; uebungen: UebungsVorgabe[]; oben?: boolean }> = {
  R: { titel: KRAFT[0]!.titel, oben: true, uebungen: [...RUECKEN, v('bizeps-kabel', 2, 10, 15), v('dead-bug', 2, 8)] },
  B: { titel: BEINE_SCHWER, uebungen: [...BEINE, v('beinbeuger-sitzend', 2, 10, 12), v('abduktoren', 2, 12, 15)] },
  A: { titel: KRAFT[2]!.titel, oben: true, uebungen: [...ARME, v('seitheben-kurzhantel', 3, 12, 15), v('crunch-kabel', 2, 10, 15)] },
  G: { titel: KRAFT[3]!.titel, uebungen: [...GANZ, v('schraegbankdruecken-kurzhantel', 2, 8, 12), v('wadenheben-sitzend', 2, 12, 15)] },
  R2: { titel: 'Rücken und Arme', oben: true, uebungen: [v('klimmzug-unterstuetzt', 3, 6, 10), v('kabelrudern', 3, 8, 12), v('reverse-butterfly', 3, 12, 15), v('bizeps-kabel', 3, 10, 15), v('dead-bug', 3, 8), v('aussenrotation-kabel', 2, 12, 15), v('rueckenstrecker', 2, 12, 15)] },
  B2: { titel: 'Beine moderat', uebungen: [v('hueftheben', 3, 8, 12), v('bulgarian-split-squat', 2, 8, 10), v('beinbeuger-sitzend', 3, 10, 12), v('wadenheben-sitzend', 3, 12, 15), v('seitstuetz', 3, 30), v('abduktoren', 2, 12, 15), v('adduktoren', 2, 12, 15)] },
  P: { titel: 'Brust und Schultern', oben: true, uebungen: [v('bankdruecken-kurzhantel', 3, 8, 12), v('schulterdruecken', 3, 8, 12), v('fliegende-kabel', 2, 12, 15), v('seitheben-kurzhantel', 3, 12, 15), v('trizeps-kabel', 3, 10, 15), v('face-pulls', 2, 12, 15), v('unterarmstuetz', 2, 30, 45)] },
  G2: { titel: 'Ganzkörper mit Kniebeuge', uebungen: [v('kniebeuge', 3, 6, 8), v('latzug', 3, 8, 12), v('bankdruecken-kurzhantel', 3, 8, 12), v('beinbeuger-sitzend', 2, 10, 12), v('unterarmstuetz', 3, 30, 45), v('schulterdruecken', 2, 8, 12), v('wadenheben', 2, 10, 15)] },
};
/** Einheiten je Hauptziel für 2, 3, 4 und 5 Krafttage. */
const AUFTEILUNG: Record<Planwunsch['haupt'], string[][]> = {
  'ruecken-beine': [['R', 'B'], ['R', 'B', 'G'], ['R', 'B', 'A', 'G'], ['R', 'B', 'A', 'G', 'R2']],
  ruecken: [['R', 'G'], ['R', 'B', 'R2'], ['R', 'B', 'P', 'R2'], ['R', 'B', 'P', 'R2', 'G']],
  beine: [['B', 'G'], ['B', 'R', 'B2'], ['B', 'R', 'B2', 'P'], ['B', 'R', 'P', 'B2', 'A']],
  oberkoerper: [['P', 'G2'], ['P', 'B', 'R'], ['P', 'B', 'R', 'A'], ['P', 'B', 'R', 'A', 'G']],
  muskelaufbau: [['G2', 'G'], ['R', 'B', 'P'], ['R', 'B', 'P', 'G'], ['R', 'B', 'P', 'G', 'A']],
};

export interface Vorlageneinheit { tag: number; titel: string; uebungen: UebungsVorgabe[] }
type Alle = ReadonlyMap<string, Uebung>;

function fuelle(k: string, stelle: number, w: Planwunsch, alle: Alle): Vorlageneinheit {
  const { titel, uebungen, oben } = BAUSTEINE[k]!, ziel = (z: Planwunsch['neben'][number]) => w.neben.includes(z);
  const mehr = w.haupt === 'muskelaufbau' || ziel('muskelaufbau');
  const extras: UebungsVorgabe[] = [
    ...(ziel('schultern') && oben ? [v('seitheben-kurzhantel', 3, 12, 15)] : []),
    ...(ziel('ausdauer') && stelle < 2 ? [v('fahrrad', 1, 600, 900)] : []),
    ...(ziel('beweglichkeit') ? (stelle % 2 ? [v('dehnen-beinrueckseite', 2, 30, 45), v('bws-drehung', 2, 8, 10)] : [v('dehnen-hueftbeuger', 2, 30, 45), v('offenes-buch', 2, 8, 10)]) : []),
  ];
  let basis = uebungen.filter((x) => !extras.some((e) => e.uebungId === x.uebungId)).map((x, i) => (mehr && i < 2 ? { ...x, saetze: x.saetze + 1 } : { ...x }));
  const passt = () => geschaetzteMinuten([...basis, ...extras], alle) <= w.minuten;
  while (!passt() && basis.length > SCHWELLEN.uebungenJeEinheit) basis = basis.slice(0, -1);
  for (let i = basis.length - 1; i >= 0 && !passt(); i--) basis[i]!.saetze = Math.min(2, basis[i]!.saetze);
  while (!passt() && extras.length) extras.pop();
  return { tag: 0, titel, uebungen: [...basis, ...extras] };
}

function* reihenfolgen<T>(l: T[]): Generator<T[]> {
  if (l.length < 2) { yield l; return; }
  for (let i = 0; i < l.length; i++) for (const r of reihenfolgen([...l.slice(0, i), ...l.slice(i + 1)])) yield [l[i]!, ...r];
}

/** Eine normale Woche: Einheiten passend zu Ziel und Zeit, so auf die Tage verteilt, dass Beine und Läufe Abstand haben. */
export function wochenVorlage(w: Planwunsch, alle: Alle): Vorlageneinheit[] {
  const tage = [...w.krafttage].sort((a, b) => a - b);
  const einheiten = AUFTEILUNG[w.haupt][tage.length - TAGE_GRENZEN.kraft[0]]!.map((k, i) => fuelle(k, i, w, alle));
  const schwer = (e: Vorlageneinheit) => schwereBeine({ typ: 'kraft', titel: e.titel, uebungen: e.uebungen, leichter: false });
  const muskeln = einheiten.map((e) => new Set(e.uebungen.map((x) => alle.get(x.uebungId)?.muskelgruppen[0])));
  const kosten = (r: number[]) => r.reduce((a, k, i) => {
    const morgen = (tage[i]! + 1) % 7, danach = tage.indexOf(morgen);
    const gemeinsam = danach >= 0 ? [...muskeln[k]!].filter((m) => muskeln[r[danach]!]!.has(m)).length : 0;
    // Zuerst die Knie, dann Erholung zwischen gleichen Muskeln, dann die übliche Reihenfolge.
    return a + (schwer(einheiten[k]!) && w.lauftage.includes(morgen) ? 100 : 0) + gemeinsam * 5 + (danach >= 0 && schwer(einheiten[k]!) && schwer(einheiten[r[danach]!]!) ? 40 : 0) + Math.abs(k - i) * 0.1;
  }, 0);
  const beste = [...reihenfolgen(einheiten.map((_, i) => i))].map((r) => [kosten(r), r] as const).reduce((a, b) => (b[0] < a[0] ? b : a))[1];
  return beste.map((k, i) => ({ ...einheiten[k]!, tag: tage[i]! }));
}

const halbe = (n: number) => Math.floor(n * 2) / 2;
/** Einstieg der Läufe: Durchschnitt der letzten vier Wochen, ohne Läufe 3 km. */
export function startKm(laeufe: Lauf[], heute: string): number {
  const L = SCHWELLEN.laufplan, k = laeufe.filter((l) => l.datum <= heute && tageZwischen(l.datum, heute) < 28).map((l) => l.distanzKm);
  return k.length ? Math.min(L.hoechstensKm, Math.max(L.startKm, halbe(k.reduce((a, b) => a + b, 0) / k.length))) : L.startKm;
}
/** Kilometer je Woche: jede normale Woche etwas mehr, jede vierte etwa ein Viertel weniger. */
export function laufKm(wochen: number, start: number): number[] {
  const L = SCHWELLEN.laufplan;
  let km = Math.max(0, start - L.schrittKm);
  return Array.from({ length: wochen }, (_, i) => ((i + 1) % SCHWELLEN.leichtereWocheAlle ? (km = Math.min(L.hoechstensKm, km + L.schrittKm)) : halbe(km * L.leichterAnteil)));
}
/** Halbmarathon-Tempo in Sekunden pro Kilometer aus dem aktuellsten Testlauf. */
export function grundtempo(laeufe: Lauf[], heute: string): number {
  const t = letzterTest(laeufe, heute), { km, sek } = AUSGANGSLAUF;
  return t ? riegel(t.dauerSek, t.distanzKm, km) / km : sek / km;
}
export const letzterTest = (laeufe: Lauf[], heute: string) =>
  laeufe.filter((l) => l.typ === 'test' && l.distanzKm >= SCHWELLEN.vo2AbKm && tageZwischen(l.datum, heute) <= SCHWELLEN.ausdauerGueltigTage).sort((a, b) => a.datum.localeCompare(b.datum)).at(-1);

/** Setzt Woche für Woche den ganzen Plan zusammen. */
export function bauePlan({ id, montag, wunsch, woche, laeufe, heute }: {
  id: string; montag: string; wunsch: Planwunsch; woche: Vorlageneinheit[]; laeufe: Lauf[]; heute: string;
}): { plan: Plan; einheiten: Planeinheit[] } {
  const km = laufKm(wunsch.wochen, startKm(laeufe, heute)), basis = Math.round(grundtempo(laeufe, heute)), lauftage = [...wunsch.lauftage].sort((a, b) => a - b);
  const leichte = km.flatMap((_, i) => ((i + 1) % SCHWELLEN.leichtereWocheAlle ? [] : [i + 1])), schnell = wunsch.neben.includes('laufleistung');
  const locker = (strecke: number): LaufVorgabe => ({ typ: 'locker', km: strecke, paceVon: basis + 35, paceBis: basis + 65 });
  const einheiten = km.flatMap((strecke, i): Planeinheit[] => {
    const nr = i + 1, leichter = leichte.includes(nr);
    const lege = (tag: number, rest: Pick<Planeinheit, 'typ' | 'titel' | 'uebungen'> & Pick<Partial<Planeinheit>, 'lauf' | 'vorlage'>, art: string): Planeinheit =>
      ({ id: `${id}-w${nr}-${art}${tag}`, planId: id, woche: nr, tag, datum: plusTage(montag, i * 7 + tag), optional: false, leichter, ...rest });
    return [
      ...woche.map((e) => lege(e.tag, { typ: 'kraft', titel: e.titel, uebungen: e.uebungen.map((x) => ({ ...x, saetze: leichter ? leichtereSaetze(x.saetze) : x.saetze })) }, 't')),
      ...lauftage.map((tag, n) => {
        const zweiter = n < lauftage.length - 1;
        const lauf: LaufVorgabe = schnell && !zweiter && nr === wunsch.wochen ? { typ: 'test', km: strecke >= 5 ? 5 : 3 }
          : schnell && zweiter && nr >= SCHWELLEN.laufplan.tempoAbWoche && !leichter ? { typ: 'tempo', km: 3, paceVon: basis - 15, paceBis: basis }
            : locker(zweiter ? Math.max(2, halbe(strecke * 0.6)) : strecke);
        return lege(tag, { typ: 'lauf', titel: LAUFNAME[lauf.typ], uebungen: [], lauf, ...(zweiter ? { vorlage: 'lauf-kurz' } : {}) }, 'l');
      }),
    ];
  }).sort((a, b) => a.datum.localeCompare(b.datum));
  return { plan: { id, zielIds: [], startdatum: montag, laufzeitWochen: wunsch.wochen, krafttage: woche.map((e) => e.tag), lauftage, leichtereWochen: leichte, wunsch }, einheiten };
}
