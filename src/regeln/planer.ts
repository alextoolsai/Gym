import { LAUFNAME, leichtereSaetze } from '../daten/plan';
import { AUFTEILUNG, BESCHWERDEN, EINHEITEN, ERSATZ, MUSTER, SCHWERPUNKTE, type Muster, type Rolle, type Teil } from '../daten/muster';
import type { AlterWunsch, Hauptziel, Lauf, LaufVorgabe, Mischung, Plan, Planeinheit, Planwunsch, Schwerpunkt, Uebung, UebungsVorgabe } from '../db/typen';
import { riegel } from './ausdauer';
import { plusTage, tageZwischen } from './datum';
import { schwereBeine } from './planung';
import { bmiVon, genauesStartgewicht, type Profil } from './profil';
import { SCHWELLEN } from './schwellen';
import { geschaetzteMinuten } from './training';
import { geraetVon, istKraft } from './uebungen';

type Spanne = [number, number];
interface Regel { name: string; kurz: string; haupt: Spanne; neben: Spanne; iso: Spanne; pause: Record<Rolle, number>; mehrSaetze: number; grund: string }
/** Was das übergeordnete Ziel an Wiederholungen, Pausen und Umfang vorgibt. */
export const HAUPTZIELE: Record<Hauptziel, Regel> = {
  muskelaufbau: { name: 'Muskelaufbau', kurz: 'Mehr Muskeln am ganzen Körper', haupt: [6, 10], neben: [8, 12], iso: [10, 15], pause: { haupt: 120, neben: 90, iso: 60, rumpf: 60 }, mehrSaetze: 0, grund: 'viele Sätze pro Muskel, 6–15 Wiederholungen' },
  kraft: { name: 'Maximalkraft', kurz: 'Schwere Gewichte, wenige Wiederholungen', haupt: [3, 6], neben: [6, 10], iso: [10, 15], pause: { haupt: 180, neben: 120, iso: 75, rumpf: 60 }, mehrSaetze: 1, grund: 'schwere Grundübungen mit 3–6 Wiederholungen und 3 Minuten Pause' },
  definition: { name: 'Definition', kurz: 'Fett verlieren, Muskeln behalten', haupt: [6, 10], neben: [8, 12], iso: [12, 15], pause: { haupt: 90, neben: 75, iso: 60, rumpf: 45 }, mehrSaetze: 0, grund: 'schwer genug, um Muskeln zu halten, mit kurzen Pausen und Ausdauer' },
  fitness: { name: 'Allgemeine Fitness', kurz: 'Kraft, Ausdauer und Beweglichkeit', haupt: [8, 12], neben: [8, 12], iso: [12, 15], pause: { haupt: 90, neben: 75, iso: 60, rumpf: 45 }, mehrSaetze: 0, grund: 'der ganze Körper mit 8–15 Wiederholungen, dazu Ausdauer' },
  ausdauer: { name: 'Ausdauer', kurz: 'Länger laufen oder fahren', haupt: [6, 10], neben: [8, 12], iso: [12, 15], pause: { haupt: 90, neben: 75, iso: 60, rumpf: 45 }, mehrSaetze: 0, grund: 'die Strecke wächst Woche für Woche, Kraft schützt die Gelenke' },
  haltung: { name: 'Gerader Rücken', kurz: 'Starker Rücken, Rumpf und Beine', haupt: [8, 12], neben: [8, 12], iso: [12, 15], pause: { haupt: 90, neben: 90, iso: 75, rumpf: 60 }, mehrSaetze: 0, grund: 'mehr Ziehen als Drücken, dazu Rumpf und unterer Rücken' },
};
export const ORTE: Record<Planwunsch['ort'], [string, string]> = {
  studio: ['Im Fitnessstudio', 'Maschinen, Kabelzug und Freihanteln'], zuhause: ['Zuhause', 'Kurzhanteln, Bank und Körpergewicht'], ohne: ['Ohne Geräte', 'Nur dein Körper und ein Rucksack'],
};
export const ERFAHRUNGEN: Record<Uebung['niveau'], [string, string]> = {
  anfang: ['Anfang', 'unter 6 Monate regelmäßig'], mittel: ['Mittel', '6 Monate bis 2 Jahre'], fortgeschritten: ['Erfahren', 'mehr als 2 Jahre'],
};
export const LAUFZEITEN = [4, 8, 12, 16, 26];
export const WOCHEN = [4, 52] as const;
export const MINUTEN = [30, 45, 60, 75, 90];
export const TAGE_GRENZEN = { kraft: [2, 6], ausdauer: [0, 4] } as const;
const KRAFTTAGE = [[0, 3], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 4, 5], [0, 1, 2, 3, 4, 5]];

/* ---------- Vorschläge aus Ziel und Profil ---------- */
export function vorgabeWunsch(haupt: Hauptziel, p: Profil): Planwunsch {
  const viel = haupt === 'muskelaufbau' || haupt === 'kraft', knie = p.beschwerden.includes('knie'), schwer = (bmiVon(p) ?? 0) >= SCHWELLEN.gelenkschonendBmi;
  const kraft = haupt === 'ausdauer' ? 2 : viel && p.erfahrung !== 'anfang' ? 4 : 3;
  const krafttage = KRAFTTAGE[kraft - 2]!, geraet = schwer;
  const ausdauer = haupt === 'ausdauer' ? (knie && !geraet ? 1 : 3) : haupt === 'muskelaufbau' || haupt === 'kraft' ? 0 : 1;
  const frei = [6, 2, 5, 1, 3].filter((t) => !krafttage.includes(t)).slice(0, ausdauer).sort((a, b) => a - b);
  const alt = (p.alter ?? 0) >= SCHWELLEN.aelter.erholung;
  const [maschine, freihantel] = alt || p.erfahrung === 'anfang' ? [50, 30] : p.erfahrung === 'mittel' ? [40, 50] : [30, 60];
  const mehr = haupt === 'kraft' ? 10 : 0;
  const form = haupt === 'muskelaufbau' || haupt === 'definition';
  return {
    haupt, schwerpunkte: haupt === 'haltung' ? ['ruecken'] : form && p.geschlecht === 'w' ? ['gesaess', 'beine'] : form && p.geschlecht === 'm' ? ['brust', 'ruecken'] : [],
    beweglich: haupt === 'haltung' || haupt === 'fitness' || alt, ort: 'studio', mischung: { maschine: maschine! - mehr, frei: freihantel! + mehr, koerper: 100 - maschine! - freihantel! },
    wochen: 12, krafttage, ausdauertage: frei, ausdauerart: geraet ? 'geraet' : 'laufen', startKm: SCHWELLEN.laufplan.startKm, minuten: 60,
  };
}
const ALT: Record<AlterWunsch['haupt'], [Hauptziel, Schwerpunkt[]]> = {
  'ruecken-beine': ['haltung', ['ruecken', 'beine']], ruecken: ['haltung', ['ruecken']], beine: ['muskelaufbau', ['beine']], oberkoerper: ['muskelaufbau', ['brust', 'schultern']], muskelaufbau: ['muskelaufbau', []],
};
/** Liest auch Pläne aus älteren Versionen und den festen Startplan. */
export function wunschVon(plan: Plan, p: Profil): Planwunsch {
  const w = plan.wunsch;
  if (w && 'mischung' in w) return w;
  const [haupt, schwerpunkte] = ALT[w?.haupt ?? 'ruecken-beine'];
  return {
    ...vorgabeWunsch(haupt, p), schwerpunkte, beweglich: !!w?.neben.includes('beweglichkeit'), wochen: plan.laufzeitWochen, minuten: w?.minuten ?? 45,
    krafttage: w?.krafttage ?? [0, 1, 4], ausdauertage: plan.lauftage, ausdauerart: 'laufen',
  };
}
/** Verschiebt einen Anteil um 10. Den Ausgleich trägt der größte andere. */
export function mische(m: Mischung, art: keyof Mischung, richtung: 1 | -1, moeglich: (keyof Mischung)[]): Mischung {
  const andere = moeglich.filter((k) => k !== art), neu = m[art] + richtung * 10;
  if (neu < 0 || neu > 100 || !andere.length) return m;
  const ziel = richtung > 0 ? andere.reduce((a, b) => (m[b] > m[a] ? b : a)) : andere.reduce((a, b) => (m[b] < m[a] ? b : a));
  return m[ziel] - richtung * 10 < 0 ? m : { ...m, [art]: neu, [ziel]: m[ziel] - richtung * 10 };
}
export const artenAm = (ort: Planwunsch['ort']): (keyof Mischung)[] => (ort === 'studio' ? ['maschine', 'frei', 'koerper'] : ort === 'zuhause' ? ['frei', 'koerper'] : ['koerper']);
export function mischungFuer(ort: Planwunsch['ort'], m: Mischung): Mischung {
  if (ort === 'ohne') return { maschine: 0, frei: 0, koerper: 100 };
  if (ort === 'studio') return m.maschine ? m : { maschine: 40, frei: 40, koerper: 20 };
  const frei = m.frei + m.maschine;
  return { maschine: 0, frei: frei || 60, koerper: frei ? m.koerper : 40 };
}

/* ---------- Übungen wählen ---------- */
export const kategorieVon = (u: Pick<Uebung, 'geraetetyp'>): keyof Mischung => (u.geraetetyp === 'block' ? 'maschine' : u.geraetetyp === 'ohne' ? 'koerper' : 'frei');
type Alle = ReadonlyMap<string, Uebung>;
/** `lauf` steht bei Läufen, sonst bei keiner. `id` verbindet dieselbe Einheit über alle Wochen. */
export interface Vorlage { id: string; tag: number; titel: string; uebungen: UebungsVorgabe[]; optional: boolean; lauf?: LaufVorgabe }

const amOrt = (u: Uebung, ort: Planwunsch['ort']) => {
  const g = u.equipment[0]!;
  return ort === 'studio' ? g !== 'Rucksack' : ['Ohne Geräte', 'Rucksack', ...(ort === 'zuhause' ? ['Kurzhanteln'] : [])].includes(g);
};
const NIVEAU = { anfang: 0, mittel: 1, fortgeschritten: 2 };

function waehler(w: Planwunsch, p: Profil, alle: Alle) {
  const saetze: Mischung = { maschine: 0, frei: 0, koerper: 0 }, schon = new Set<string>(), bm = bmiVon(p);
  const inListe = (feld: 'meiden' | 'ungern', id: string) => p.beschwerden.some((b) => BESCHWERDEN[b][feld].split(' ').includes(id));
  return (muster: Muster, inEinheit: Set<string>, anzahl: number): Uebung | undefined => {
    const M = MUSTER[muster];
    const moeglich = M.uebungen.flatMap((id, rang) => {
      const u = alle.get(id);
      if (!u || inEinheit.has(id) || !amOrt(u, w.ort) || inListe('meiden', id)) return [];
      if (NIVEAU[u.niveau] - NIVEAU[p.erfahrung] > 1 || (u.niveau === 'fortgeschritten' && (p.alter ?? 0) >= SCHWELLEN.aelter.erholung)) return [];
      if (['klimmzug', 'klimmzug-untergriff'].includes(id) && (p.erfahrung === 'anfang' || (p.geschlecht === 'w' && p.erfahrung !== 'fortgeschritten') || (bm ?? 0) >= SCHWELLEN.startgewicht.hoechsterBmi)) return [];
      // Die leere Stange wiegt schon 20 kg. Ist das zu schwer, kommt eine Übung mit feineren Stufen.
      if (u.geraetetyp === 'langhantel' && (genauesStartgewicht(u, p, HAUPTZIELE[w.haupt].haupt[1]) ?? 99) < 20) return [];
      return [{ u, rang }];
    });
    const erlaubt = moeglich.filter(({ u }) => w.mischung[kategorieVon(u)] > 0);
    // Rumpf und Waden gibt es nicht mit jeder Geräteart. Besser eine andere Art als gar nicht.
    const liste = erlaubt.length ? erlaubt : M.rolle === 'rumpf' || muster === 'waden' ? moeglich : [];
    const gesamt = saetze.maschine + saetze.frei + saetze.koerper + anzahl;
    const kosten = ({ u, rang }: { u: Uebung; rang: number }) => {
      const k = kategorieVon(u);
      let c = rang * 0.3 + (schon.has(u.id) ? (w.haupt === 'kraft' && M.rolle === 'haupt' ? 0 : 1.6) : 0);
      for (const x of ['maschine', 'frei', 'koerper'] as const) c += ((saetze[x] + (x === k ? anzahl : 0) - (w.mischung[x] / 100) * gesamt) ** 2) * 0.07;
      if (NIVEAU[u.niveau] > NIVEAU[p.erfahrung]) c += 1.2;
      if (inListe('ungern', u.id)) c += 2.5;
      // Ohne Zusatzgewicht taugt eine Beinübung nur als Hauptübung, wenn viel Körpergewicht gewünscht ist.
      if (k === 'koerper' && M.rolle === 'haupt' && ['knie', 'huefte', 'gesaess'].includes(muster) && w.mischung.koerper <= 30) c += 3;
      if (u.geraetetyp === 'langhantel') c += (w.haupt === 'kraft' && M.rolle === 'haupt' ? -1.5 : 0) + ((p.alter ?? 0) >= SCHWELLEN.aelter.erholung ? 1 : 0);
      if (u.id === 'liegestuetz' && p.erfahrung === 'anfang' && (p.geschlecht === 'w' || (bm ?? 0) >= SCHWELLEN.startgewicht.hoechsterBmi)) c += 2;
      return c;
    };
    const beste = liste.map((x) => [kosten(x), x.u] as const).reduce<readonly [number, Uebung] | undefined>((a, b) => (!a || b[0] < a[0] ? b : a), undefined)?.[1];
    if (beste) { saetze[kategorieVon(beste)] += anzahl; schon.add(beste.id); }
    return beste;
  };
}

function vorgabeFuer(u: Uebung, rolle: Rolle, vorn: boolean, saetze: number, w: Planwunsch, p: Profil): UebungsVorgabe {
  const Z = HAUPTZIELE[w.haupt], r: Rolle = rolle === 'haupt' && !vorn ? 'neben' : rolle;
  let [von, bis] = r === 'rumpf' ? [10, 15] : Z[r];
  // Schwere Bereiche erst mit Erfahrung, vorsichtiger im Alter und bei Beschwerden.
  if (r === 'haupt' && w.haupt === 'kraft' && u.geraetetyp !== 'langhantel') [von, bis] = [5, 8];
  if (r === 'haupt' && (p.erfahrung === 'anfang' || (p.alter ?? 0) >= SCHWELLEN.aelter.bereich || p.beschwerden.length)) { if (w.haupt === 'kraft') [von, bis] = [5, 8]; else if (von < 8) [von, bis] = [8, 12]; }
  if (u.messart === 'wiederholungen') [von, bis] = u.jeSeite ? [8, 12] : r === 'haupt' || r === 'neben' ? [6, 15] : [10, 15];
  if (u.messart === 'sekunden') [von, bis] = p.erfahrung === 'anfang' ? [20, 40] : [30, 60];
  return { uebungId: u.id, saetze, von, bis, pauseSek: Z.pause[r] };
}

/** Vorgabe für eine von Hand gewählte Übung, passend zum Ziel des Plans. */
export function vorgabeZumZiel(u: Uebung, w: Planwunsch, p: Profil): UebungsVorgabe | undefined {
  if (!istKraft(u)) return undefined;
  const rolle = (Object.keys(MUSTER) as Muster[]).map((m) => MUSTER[m]).find((m) => (m.uebungen as readonly string[]).includes(u.id))?.rolle ?? 'iso';
  return vorgabeFuer(u, rolle, rolle === 'haupt', p.erfahrung === 'anfang' ? 2 : 3, w, p);
}

const ROLLEN: Rolle[] = ['haupt', 'neben', 'iso', 'rumpf'];
function baueEinheit(k: string, w: Planwunsch, p: Profil, alle: Alle, waehle: ReturnType<typeof waehler>): Omit<Vorlage, 'id' | 'tag'> {
  const E = EINHEITEN[k]!, anfang = p.erfahrung === 'anfang', aelter = (p.alter ?? 0) >= SCHWELLEN.aelter.erholung;
  const tausche = (m: Muster) => p.beschwerden.reduce<Muster>((a, b) => ERSATZ[b]?.[a] ?? a, m);
  const passt = (t: Teil) => t === 'ganz' || E.teil === 'ganz' || E.teil === t;
  const wichtig = w.schwerpunkte.filter((s) => passt(SCHWERPUNKTE[s].teil)).flatMap((s) => SCHWERPUNKTE[s].muster.map(tausche)).filter((m) => !E.ohne?.includes(m));
  let plaetze = [...new Set(E.muster.map(tausche))];
  // Schwerpunkte rücken nach vorn, eine Übung dafür kommt dazu.
  const dazu = wichtig.find((m) => !plaetze.includes(m)) ?? wichtig.find((m) => MUSTER[m].rolle === 'iso');
  if (dazu) plaetze.splice(2, 0, dazu);
  plaetze = [...plaetze].sort((a, b) => (plaetze.indexOf(a) - (wichtig.includes(a) ? 2.5 : 0)) - (plaetze.indexOf(b) - (wichtig.includes(b) ? 2.5 : 0)));
  const grund = anfang ? 2 : 3, hoechstens = anfang || aelter || w.minuten < 45 ? 3 : 4;

  const extras: UebungsVorgabe[] = [];
  if (!w.ausdauertage.length && ['definition', 'fitness', 'ausdauer'].includes(w.haupt)) {
    extras.push(w.ort === 'studio' ? { uebungId: p.beschwerden.includes('knie') || (bmiVon(p) ?? 0) >= SCHWELLEN.gelenkschonendBmi ? 'crosstrainer' : 'fahrrad', saetze: 1, von: 600, bis: 900 } : { uebungId: 'schattenboxen', saetze: 3, von: 45, bis: 90 });
  }
  if (w.beweglich) extras.push({ uebungId: E.teil === 'oben' ? 'offenes-buch' : 'dehnen-hueftbeuger', saetze: 2, von: E.teil === 'oben' ? 8 : 30, bis: E.teil === 'oben' ? 10 : 45 });
  const drin = new Set<string>(), uebungen: UebungsVorgabe[] = [], reihe = new Map<string, number>();
  let schwere = 0;
  const zeit = (l: UebungsVorgabe[]) => geschaetzteMinuten([...l, ...extras], alle);
  for (const m of plaetze) {
    const { rolle } = MUSTER[m], vorn = rolle === 'haupt' && schwere < 2;
    const saetze = Math.min(hoechstens, grund + (vorn ? 1 + (HAUPTZIELE[w.haupt].mehrSaetze && !anfang ? 1 : 0) : 0) + (wichtig.includes(m) && !vorn ? 1 : 0) - (rolle === 'rumpf' && !anfang ? 1 : 0));
    const probe = [...uebungen, { uebungId: '', saetze, von: 10, bis: 10, pauseSek: HAUPTZIELE[w.haupt].pause[rolle === 'haupt' && !vorn ? 'neben' : rolle] }];
    if (uebungen.length >= SCHWELLEN.uebungenJeEinheit && zeit(probe) > w.minuten) continue;
    const u = waehle(m, drin, saetze);
    if (!u) continue;
    drin.add(u.id);
    if (vorn) schwere++;
    reihe.set(u.id, ROLLEN.indexOf(vorn ? 'haupt' : rolle === 'haupt' ? 'neben' : rolle));
    uebungen.push(vorgabeFuer(u, rolle, vorn, saetze, w, p));
    if (uebungen.length >= SCHWELLEN.uebungenHoechstens) break;
  }
  for (let i = uebungen.length - 1; i >= 0 && zeit(uebungen) > w.minuten; i--) uebungen[i]!.saetze = Math.min(2, uebungen[i]!.saetze);
  while (zeit(uebungen) > w.minuten && extras.length) extras.pop();
  while (zeit(uebungen) > w.minuten && uebungen.length > SCHWELLEN.uebungenJeEinheit) uebungen.pop();
  for (let i = uebungen.length - 1; i >= 0 && zeit(uebungen) > w.minuten; i--) uebungen[i]!.pauseSek = Math.min(60, uebungen[i]!.pauseSek!);
  // Bleibt Zeit übrig, bekommen die wichtigsten Übungen noch einen Satz.
  for (const v of uebungen) if (v.saetze < hoechstens && zeit(uebungen.map((x) => (x === v ? { ...x, saetze: x.saetze + 1 } : x))) <= w.minuten - 5) v.saetze += 1;
  // Schwere Grundübungen zuerst, Rumpf zuletzt.
  uebungen.sort((a, b) => reihe.get(a.uebungId)! - reihe.get(b.uebungId)!);
  return { titel: E.titel, uebungen: [...uebungen, ...extras], optional: false };
}

function* reihenfolgen<T>(l: T[]): Generator<T[]> {
  if (l.length < 2) { yield l; return; }
  for (let i = 0; i < l.length; i++) for (const r of reihenfolgen([...l.slice(0, i), ...l.slice(i + 1)])) yield [l[i]!, ...r];
}

const LOCKER = (km: number, tempo: number | undefined): LaufVorgabe => ({ typ: 'locker', km, ...(tempo ? { paceVon: tempo + 35, paceBis: tempo + 65 } : {}) });
export const neueId = () => crypto.randomUUID();
/** Ausdauertage als Läufe oder gelenkschonend am Gerät. Der letzte der Woche ist der längste. */
export function ausdauerVorlagen(w: Planwunsch, p: Profil): Vorlage[] {
  const tage = [...w.ausdauertage].sort((a, b) => a - b);
  return tage.map((tag, i) => {
    const lang = i === tage.length - 1;
    if (w.ausdauerart === 'laufen') return { id: lang ? 'lauf' : `lauf-kurz${i || ''}`, tag, titel: LAUFNAME.locker, uebungen: [], optional: false, lauf: LOCKER(lang ? w.startKm : kurz(w.startKm), undefined) };
    const minuten = p.erfahrung === 'anfang' ? [20, 30] : [30, 45];
    return { id: neueId(), tag, titel: 'Ausdauer', optional: false, uebungen: [{ uebungId: w.ort !== 'studio' ? 'schattenboxen' : i % 2 ? 'crosstrainer' : 'fahrrad', saetze: w.ort === 'studio' ? 1 : 6, von: w.ort === 'studio' ? minuten[0]! * 60 : 60, bis: w.ort === 'studio' ? minuten[1]! * 60 : 120 }] };
  });
}

/** Eine normale Woche: Übungen passend zu allen Antworten, so verteilt, dass gleiche Muskeln Abstand haben. */
export function wochenVorlage(w: Planwunsch, p: Profil, alle: Alle): Vorlage[] {
  const tage = [...w.krafttage].sort((a, b) => a - b), ausdauer = ausdauerVorlagen(w, p);
  if (w.selbst) return [...tage.map((tag, i) => ({ id: neueId(), tag, titel: `Training ${'ABCDEFG'[i]}`, uebungen: [], optional: false })), ...ausdauer].sort((a, b) => a.tag - b.tag);
  const waehle = waehler(w, p, alle);
  const einheiten = AUFTEILUNG[w.haupt === 'haltung' ? 'haltung' : 'normal'][tage.length - TAGE_GRENZEN.kraft[0]]!.map((k) => baueEinheit(k, w, p, alle, waehle));
  begrenze(einheiten, w, p, alle);
  fuelleLuecken(einheiten, w, p, alle, waehle);
  const schwer = (e: Pick<Vorlage, 'titel' | 'uebungen'>) => schwereBeine({ typ: 'kraft', titel: e.titel, uebungen: e.uebungen, leichter: false });
  const muskeln = einheiten.map((e) => new Set(e.uebungen.map((x) => alle.get(x.uebungId)?.muskelgruppen[0])));
  const kosten = (r: number[]) => r.reduce((a, k, i) => {
    const morgen = (tage[i]! + 1) % 7, danach = tage.indexOf(morgen);
    const gemeinsam = danach >= 0 ? [...muskeln[k]!].filter((m) => muskeln[r[danach]!]!.has(m)).length : 0;
    return a + (schwer(einheiten[k]!) && w.ausdauerart === 'laufen' && w.ausdauertage.includes(morgen) ? 100 : 0) + gemeinsam * 5 + (danach >= 0 && schwer(einheiten[k]!) && schwer(einheiten[r[danach]!]!) ? 40 : 0) + Math.abs(k - i) * 0.1;
  }, 0);
  const beste = [...reihenfolgen(einheiten.map((_, i) => i))].map((r) => [kosten(r), r] as const).reduce((a, b) => (b[0] < a[0] ? b : a))[1];
  return [...beste.map((k, i) => ({ ...einheiten[k]!, id: neueId(), tag: tage[i]! })), ...ausdauer].sort((a, b) => a.tag - b.tag);
}

/** Kein Muskel bekommt mehr Sätze pro Woche, als er verkraftet. Gekürzt wird bei den hinteren Übungen. */
function begrenze(einheiten: { uebungen: UebungsVorgabe[] }[], w: Planwunsch, p: Profil, alle: Alle) {
  const S = SCHWELLEN.wochensaetze, wichtig = w.schwerpunkte.flatMap((s) => SCHWERPUNKTE[s].muskeln);
  const grenze = (m: string) => S.hoechstens[p.erfahrung] * (wichtig.length && !wichtig.includes(m) ? S.anteilOhneSchwerpunkt : 1);
  const kuerze = (muskel: string): boolean => {
    const mit = einheiten.flatMap((e) => e.uebungen.map((v, j) => ({ e, v, j, i: alle.get(v.uebungId)!.muskelgruppen.indexOf(muskel) }))).filter((x) => x.i >= 0 && istKraft(alle.get(x.v.uebungId)!));
    const weniger = mit.filter((x) => x.v.saetze > 2).sort((a, b) => Number(a.i > 0) - Number(b.i > 0) || b.v.saetze - a.v.saetze || b.j - a.j)[0];
    if (weniger) { weniger.v.saetze -= 1; return true; }
    const weg = mit.filter((x) => x.i === 0 && x.j > 0 && x.e.uebungen.length > SCHWELLEN.uebungenJeEinheit).sort((a, b) => b.j - a.j)[0];
    if (weg) weg.e.uebungen.splice(weg.j, 1);
    return !!weg;
  };
  for (let n = 0; n < 200; n++) {
    const zuViel = [...wochensaetze(einheiten, alle)].filter(([m, s]) => s > grenze(m)).sort((a, b) => b[1] / grenze(b[0]) - a[1] / grenze(a[0]));
    if (!zuViel.some(([m]) => kuerze(m))) return;
  }
}

/** Einzelne fertige Einheit, zum Einfügen in den Plan. */
const LUECKEN: [string, Muster][] = [['Waden', 'waden'], ['Bizeps', 'bizeps'], ['Trizeps', 'trizeps'], ['Hintere Schulter', 'hintereSchulter'], ['Bauch', 'bauch']];
/** Ein kleiner Muskel ganz ohne Satz bekommt eine Übung: wo noch Zeit ist, sonst anstelle einer entbehrlichen. */
function fuelleLuecken(einheiten: Omit<Vorlage, 'id' | 'tag'>[], w: Planwunsch, p: Profil, alle: Alle, waehle: ReturnType<typeof waehler>) {
  const beine = einheiten.some((e) => e.uebungen.some((v) => alle.get(v.uebungId)!.muskelgruppen[0] === 'Oberschenkel vorne'));
  const saetze = Math.min(4, Math.max(2, Math.ceil(mindestsaetze(w.haupt, p.erfahrung) / 2)));
  for (const [muskel, muster] of LUECKEN) {
    if ((wochensaetze(einheiten, alle).get(muskel) ?? 0) > 0) continue;
    const passend = einheiten.filter((e) => muster === 'bauch' || !beine || e.uebungen.some((v) => alle.get(v.uebungId)!.muskelgruppen[0] === 'Oberschenkel vorne') === (muster === 'waden') || /Ganzkörper/.test(e.titel));
    const u = passend.length ? waehle(muster, new Set(einheiten.flatMap((e) => e.uebungen.map((v) => v.uebungId))), 2) : undefined;
    if (!u) continue;
    for (let n = saetze; n >= 2; n--) {
      const neu = vorgabeFuer(u, MUSTER[muster].rolle, false, n, w, p);
      const mit = (e: (typeof einheiten)[number], ohne?: UebungsVorgabe) => {
        const l = e.uebungen.filter((v) => v !== ohne), i = l.findIndex((v) => !istKraft(alle.get(v.uebungId)!) || ['Bauch', 'Seitlicher Rumpf'].includes(alle.get(v.uebungId)!.muskelgruppen[0]!));
        return i < 0 ? [...l, neu] : [...l.slice(0, i), neu, ...l.slice(i)];
      };
      const geht = (l: UebungsVorgabe[]) => l.length <= SCHWELLEN.uebungenHoechstens && geschaetzteMinuten(l, alle) <= w.minuten;
      const frei = passend.find((e) => geht(mit(e)));
      if (frei) { frei.uebungen = mit(frei); break; }
      // Entbehrlich ist nur, was seinen Muskel auch ohne diese Übung im Zielbereich lässt.
      const stand = bilanz(einheiten, alle, w.haupt, p.erfahrung).filter((b) => b.stand !== 'wenig').map((b) => b.muskel);
      const tausch = passend.flatMap((e) => e.uebungen.slice(2).reverse().map((v) => ({ e, v }))).find(({ e, v }) => {
        if (!istKraft(alle.get(v.uebungId)!) || LUECKEN.some(([m]) => m !== muskel && alle.get(v.uebungId)!.muskelgruppen[0] === m && !einheiten.some((x) => x.uebungen.some((y) => y !== v && alle.get(y.uebungId)!.muskelgruppen[0] === m))) || !geht(mit(e, v))) return false;
        const danach = new Map(bilanz(einheiten.map((x) => (x === e ? { uebungen: mit(e, v) } : x)), alle, w.haupt, p.erfahrung).map((b) => [b.muskel, b.stand]));
        return stand.every((m) => danach.get(m) !== 'wenig');
      });
      if (tausch) { tausch.e.uebungen = mit(tausch.e, tausch.v); break; }
    }
  }
}

export const EINHEITENVORSCHLAEGE = ['GA', 'OA', 'UA', 'DR', 'ZI', 'RU'] as const;
export const schlageEinheitVor = (k: string, w: Planwunsch, p: Profil, alle: Alle): Omit<Vorlage, 'id' | 'tag'> => baueEinheit(k, w, p, alle, waehler(w, p, alle));

/** Tatsächliche Anteile der Sätze in Prozent. */
export function mischungVon(woche: Vorlage[], alle: Alle): Mischung {
  const s: Mischung = { maschine: 0, frei: 0, koerper: 0 };
  for (const v of woche.flatMap((e) => e.uebungen)) { const u = alle.get(v.uebungId); if (u && istKraft(u)) s[kategorieVon(u)] += v.saetze; }
  const n = s.maschine + s.frei + s.koerper || 1;
  return { maschine: Math.round((s.maschine / n) * 100), frei: Math.round((s.frei / n) * 100), koerper: Math.round((s.koerper / n) * 100) };
}

/** Sätze pro Woche und Muskel. Mitarbeitende Muskeln zählen halb. */
export function wochensaetze(woche: Pick<Vorlage, 'uebungen'>[], alle: Alle): Map<string, number> {
  const aus = new Map<string, number>();
  for (const v of woche.flatMap((e) => e.uebungen)) {
    const u = alle.get(v.uebungId);
    if (u && istKraft(u)) u.muskelgruppen.forEach((m, i) => aus.set(m, (aus.get(m) ?? 0) + v.saetze * (i ? SCHWELLEN.anteilNebenmuskel : 1)));
  }
  return aus;
}
const KLEINE = ['Bizeps', 'Trizeps', 'Hintere Schulter', 'Waden', 'Bauch', 'Unterer Rücken', 'Seitlicher Rumpf'];
/** Die Bilanz zeigt nur Muskeln, für die ein fester Umfang sinnvoll ist. */
export const BILANZMUSKELN = ['Oberschenkel vorne', 'Beinrückseite', 'Gesäß', 'Latissimus', 'Oberer Rücken', 'Brust', 'Schultern', ...KLEINE.slice(0, 5)];
export interface Bilanz { muskel: string; saetze: number; von: number; bis: number; stand: 'wenig' | 'gut' | 'viel' }
/** Sätze pro Woche gegen den Umfang, den Ziel und Erfahrung brauchen. Kleine Muskeln brauchen die Hälfte. */
export function bilanz(woche: Pick<Vorlage, 'uebungen'>[], alle: Alle, haupt: Hauptziel, erfahrung: Uebung['niveau']): Bilanz[] {
  const s = wochensaetze(woche, alle), von = mindestsaetze(haupt, erfahrung), bis = SCHWELLEN.wochensaetze.hoechstens[erfahrung];
  return BILANZMUSKELN.map((muskel) => {
    const saetze = s.get(muskel) ?? 0, ab = KLEINE.includes(muskel) ? von / 2 : von;
    return { muskel, saetze, von: ab, bis, stand: saetze < ab ? 'wenig' : saetze > bis ? 'viel' : 'gut' };
  });
}
export const mindestsaetze = (haupt: Hauptziel, erfahrung: Uebung['niveau']) => {
  const S = SCHWELLEN.wochensaetze;
  return (haupt === 'muskelaufbau' || haupt === 'kraft' || haupt === 'definition' ? S[haupt] : S.sonst)[erfahrung];
};

/** Sagt in kurzen Sätzen, welche Antwort was bewirkt hat. */
export function gruende(w: Planwunsch, p: Profil, woche: Vorlage[], alle: Alle): string[] {
  const m = mischungVon(woche, alle), aus = [`${HAUPTZIELE[w.haupt].name}: ${HAUPTZIELE[w.haupt].grund}.`];
  if (w.schwerpunkte.length) aus.push(`Schwerpunkt ${w.schwerpunkte.map((s) => SCHWERPUNKTE[s].name).join(' und ')}: steht vorn und bekommt zusätzliche Sätze.`);
  if (w.ort === 'studio') aus.push(`Mischung nach Sätzen: ${m.maschine} % Maschinen und Kabel, ${m.frei} % Freihanteln, ${m.koerper} % Körpergewicht.`);
  aus.push(p.erfahrung === 'anfang' ? 'Anfang: weniger Sätze und Übungen, die schnell sicher sitzen.' : p.erfahrung === 'mittel' ? 'Mittlere Erfahrung: drei bis vier Sätze je Übung.' : 'Erfahren: voller Umfang, auch anspruchsvolle Übungen.');
  if (p.gewichtKg) aus.push(`Startgewichte: berechnet aus ${`${p.gewichtKg}`.replace('.', ',')} kg Körpergewicht${p.geschlecht ? ', Geschlecht' : ''}${p.alter ? ', Alter' : ''} und Erfahrung.${[...woche.flatMap((e) => e.uebungen)].length && p.geschlecht === 'w' ? ' Wo die leere 20-kg-Stange zu schwer wäre, stehen Übungen mit feineren Stufen.' : ''}`);
  if ((p.alter ?? 0) >= SCHWELLEN.aelter.erholung) aus.push(`${p.alter} Jahre: jede dritte Woche leichter, moderate Gewichte und Beweglichkeit.`);
  else if ((p.alter ?? 0) >= SCHWELLEN.aelter.bereich) aus.push(`${p.alter} Jahre: etwas mehr Wiederholungen statt sehr schwerer Gewichte.`);
  for (const b of p.beschwerden) aus.push(BESCHWERDEN[b].hinweis);
  if (w.ausdauerart === 'geraet' && w.ausdauertage.length) aus.push('Ausdauer am Gerät statt Laufen: schont Knie und Sprunggelenke.');
  return aus;
}

/* ---------- Läufe ---------- */
const halbe = (n: number) => Math.floor(n * 2) / 2;
const kurz = (km: number) => Math.max(2, halbe(km * 0.6));
/** Einstieg der Läufe: Durchschnitt der letzten vier Wochen. */
export function startKm(laeufe: Lauf[], heute: string): number | undefined {
  const k = laeufe.filter((l) => l.datum <= heute && tageZwischen(l.datum, heute) < 28).map((l) => l.distanzKm);
  return k.length ? Math.max(1, halbe(k.reduce((a, b) => a + b, 0) / k.length)) : undefined;
}
export const leichtereAlle = (p: Pick<Profil, 'alter'>) => ((p.alter ?? 0) >= SCHWELLEN.aelter.erholung ? 3 : SCHWELLEN.leichtereWocheAlle);
/** Kilometer je Woche: jede normale Woche etwas mehr, in leichteren etwa ein Viertel weniger. */
export function laufKm(wochen: number, start: number, { alle = SCHWELLEN.leichtereWocheAlle as number, bis = SCHWELLEN.laufplan.hoechstensKm as number, prozent = 0 } = {}): number[] {
  const L = SCHWELLEN.laufplan;
  let km = 0;
  return Array.from({ length: wochen }, (_, i) => {
    if ((i + 1) % alle === 0) return Math.max(1, halbe(km * L.leichterAnteil));
    km = km ? Math.min(Math.max(bis, start), km + Math.max(L.schrittKm, halbe((km * prozent) / 100))) : start;
    return km;
  });
}
/** Nur mit dem Ziel Ausdauer und ohne Knieprobleme wächst die Strecke um bis zu 10 % statt fest 0,5 km. */
export const laufAufbau = (w: Planwunsch, p: Profil) => ({
  alle: leichtereAlle(p), prozent: w.haupt === 'ausdauer' && !p.beschwerden.includes('knie') ? SCHWELLEN.laufplan.ausdauerProzent : 0,
  bis: w.ziel?.art === 'strecke' ? Math.min(SCHWELLEN.laufplan.laengsterKm, w.ziel.wert) : SCHWELLEN.laufplan.hoechstensKm,
});

export const letzterTest = (laeufe: Lauf[], heute: string) =>
  laeufe.filter((l) => l.typ === 'test' && l.distanzKm >= SCHWELLEN.vo2AbKm && tageZwischen(l.datum, heute) <= SCHWELLEN.ausdauerGueltigTage).sort((a, b) => a.datum.localeCompare(b.datum)).at(-1);
/** Halbmarathon-Tempo in Sekunden pro Kilometer. Ohne Test oder früheres Ergebnis keine Vorgabe. */
export function grundtempo(laeufe: Lauf[], heute: string, frueher?: { km: number; sek: number }): number | undefined {
  const t = letzterTest(laeufe, heute), b = t ? { km: t.distanzKm, sek: t.dauerSek } : frueher, HM = 21.0975;
  return b && Math.round(riegel(b.sek, b.km, HM) / HM);
}

export interface Bauplan { id: string; montag: string; wunsch: Planwunsch; woche: Vorlage[]; profil: Profil; tempo?: number | undefined }
/** Setzt Woche für Woche den ganzen Plan zusammen. */
export function bauePlan({ id, montag, wunsch, woche, profil, tempo }: Bauplan): { plan: Plan; einheiten: Planeinheit[] } {
  const alle = leichtereAlle(profil), aufbau = laufAufbau(wunsch, profil), einheiten: Planeinheit[] = [];
  const reihen = new Map(woche.flatMap((v) => (v.lauf ? [[v.id, laufKm(wunsch.wochen, v.id === 'lauf' ? v.lauf.km : Math.max(2, v.lauf.km), v.id === 'lauf' ? aufbau : { ...aufbau, bis: kurz(aufbau.bis) })] as const] : [])));
  const lang = woche.filter((v) => v.lauf).at(-1)?.id;
  for (let nr = 1; nr <= wunsch.wochen; nr++) {
    const leichter = nr % alle === 0;
    for (const v of woche) {
      let lauf: LaufVorgabe | undefined;
      if (v.lauf) {
        const km = reihen.get(v.id)![nr - 1]!;
        // Mit Streckenziel steht am Ende die ganze Strecke.
        lauf = wunsch.ziel?.art === 'strecke' && v.id === lang && nr === wunsch.wochen ? { typ: 'test', km: Math.round(wunsch.ziel.wert * 10) / 10 }
          : wunsch.haupt === 'ausdauer' && v.id !== lang && v.id === 'lauf-kurz' && tempo && nr >= SCHWELLEN.laufplan.tempoAbWoche && !leichter && !profil.beschwerden.includes('knie') ? { typ: 'tempo', km: Math.min(km, 5), paceVon: tempo - 15, paceBis: tempo }
            : LOCKER(km, tempo);
      }
      einheiten.push({
        id: `${id}-w${nr}-${v.id}`, planId: id, woche: nr, tag: v.tag, datum: plusTage(montag, (nr - 1) * 7 + v.tag), typ: lauf ? 'lauf' : 'kraft', titel: lauf ? LAUFNAME[lauf.typ] : v.titel.trim(),
        uebungen: v.uebungen.map((x) => ({ ...x, saetze: leichter ? leichtereSaetze(x.saetze) : x.saetze })), optional: v.optional, leichter, vorlage: v.id, ...(lauf ? { lauf } : {}),
      });
    }
  }
  einheiten.sort((a, b) => a.datum.localeCompare(b.datum));
  const wochen = Array.from({ length: wunsch.wochen }, (_, i) => i + 1);
  return { plan: { id, zielIds: [], startdatum: montag, laufzeitWochen: wunsch.wochen, krafttage: woche.filter((v) => !v.lauf).map((v) => v.tag), lauftage: woche.filter((v) => v.lauf).map((v) => v.tag), leichtereWochen: wochen.filter((n) => n % alle === 0), wunsch }, einheiten };
}
/** Fürs Verständnis im Vorschlag: Gerätearten der Übungsliste. */
export const geraeteVon = (woche: Vorlage[], alle: Alle) => [...new Set(woche.flatMap((e) => e.uebungen.flatMap((v) => { const u = alle.get(v.uebungId); return u ? [geraetVon(u)] : []; })))];
