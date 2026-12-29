import type { Plan, Planeinheit } from '../db/typen';
import { wochentag } from './datum';
import type { Vorlage } from './planer';
import { vorlageVon } from './planung';

const inhalt = (e: Pick<Planeinheit, 'titel' | 'uebungen' | 'optional'>) => JSON.stringify([e.titel, e.optional, e.uebungen]);
const haeufigster = <T,>(l: T[], von: (x: T) => string): T => {
  const n = new Map<string, number>();
  for (const x of l) n.set(von(x), (n.get(von(x)) ?? 0) + 1);
  return l.reduce((a, b) => (n.get(von(b))! > n.get(von(a))! ? b : a));
};

export interface Planwoche { woche: Vorlage[]; /** Kommende Einheiten, die zu einer Vorlage gehören. */ gruppen: Map<string, Planeinheit[]> }
/**
 * Leitet aus den kommenden Einheiten eine normale Woche ab. Was nur einmal im Plan steht, gehört nicht dazu,
 * und einmalig angepasste Einheiten verändern die Vorlage nicht.
 */
export function planwoche(plan: Pick<Plan, 'id'>, einheiten: Planeinheit[], benutzt: ReadonlySet<string | undefined>, heute: string): Planwoche {
  const alle = new Map<string, Planeinheit[]>();
  for (const e of einheiten.filter((x) => x.planId === plan.id)) alle.set(vorlageVon(e), [...(alle.get(vorlageVon(e)) ?? []), e]);
  const gruppen = new Map<string, Planeinheit[]>(), woche: Vorlage[] = [];
  for (const [id, liste] of alle) {
    const kommende = liste.filter((e) => e.datum >= heute && !benutzt.has(e.id));
    if (!kommende.length || liste.length < 2) continue;
    const normal = liste.filter((e) => !e.leichter && e.datum >= heute), basis = normal.length ? normal : liste.filter((e) => !e.leichter).length ? liste.filter((e) => !e.leichter) : liste;
    const muster = haeufigster(basis, inhalt), tag = wochentag(haeufigster(kommende, (e) => `${wochentag(e.datum)}`).datum), erster = kommende.sort((a, b) => a.datum.localeCompare(b.datum)).find((e) => !e.leichter) ?? kommende[0]!;
    gruppen.set(id, kommende);
    woche.push({ id, tag, titel: muster.titel, uebungen: muster.uebungen.map((v) => ({ ...v })), optional: muster.optional, ...(erster.lauf ? { lauf: { ...erster.lauf } } : {}) });
  }
  return { woche: woche.sort((a, b) => a.tag - b.tag || a.titel.localeCompare(b.titel, 'de')), gruppen };
}

/** Einmalig angepasst ist, was weder der Vorlage noch ihrer leichteren Fassung entspricht. */
export const istAngepasst = (e: Planeinheit, v: Vorlage, leichter: (n: number) => number) =>
  !e.lauf && inhalt(e) !== inhalt(v) && inhalt(e) !== inhalt({ ...v, uebungen: v.uebungen.map((x) => ({ ...x, saetze: leichter(x.saetze) })) });
