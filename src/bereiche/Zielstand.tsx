import type { AnalyseDaten } from '../bausteine/analyse';
import { useProfil } from '../bausteine/daten';
import { Marke } from '../bausteine/Diagramme';
import { Symbol } from '../bausteine/Symbol';
import type { Plan, Planwunsch } from '../db/typen';
import { bewegung, laufUrteil } from '../regeln/ausdauer';
import { tagKurz } from '../regeln/datum';
import { HAUPTZIELE } from '../regeln/planer';
import { planEnde, planstand } from '../regeln/prognose';
import { istKraft } from '../regeln/uebungen';
import { pruefpunkte, zielstand } from '../regeln/zielstand';
import { begruendung, urteilstitel } from './urteil';

/** Ein Workout nur auf dem Fahrrad ist kein Krafttag. */
export function bewegungVon(daten: AnalyseDaten, heute: string) {
  const liste = [...daten.sitzungen], von = (id: string) => daten.uebungen.get(id);
  const mitKraft = new Set(liste.flatMap(([id, l]) => { const u = von(id); return u && istKraft(u) ? l.map((x) => x.workoutId) : []; }));
  const geraete = liste.flatMap(([id, l]) => (von(id)?.art === 'ausdauer' ? l.map((x) => ({ datum: x.datum, sek: x.saetze.reduce((a, s) => a + (s.sekunden ?? 0), 0) })) : []));
  return bewegung(daten.laeufe, daten.workouts.filter((w) => mitKraft.has(w.id)), heute, geraete);
}

/** Überschrift für Heute und Analyse. Sie urteilt über das, worauf es beim Ziel ankommt. */
export function hauptaussage(daten: AnalyseDaten, wunsch: Planwunsch | undefined, heute: string): { titel: string; text: string } {
  const kraft = { titel: urteilstitel(daten.ganz), text: begruendung(daten.ganz, true) };
  if (wunsch?.haupt === 'ausdauer' && wunsch.ausdauerart === 'laufen') {
    const l = laufUrteil(daten.laeufe, heute);
    if (l) return { titel: { besser: 'Du läufst schneller', stabil: 'Dein Lauftempo ist stabil', schlechter: 'Dein Lauftempo lässt nach' }[l.urteil], text: 'Verglichen mit deinem vorigen Lauf dieser Art.' };
    if (daten.laeufe.length > 3) {
      const l4 = daten.laeufe.slice(-4), neu = l4.at(-1)!.distanzKm, weiteste = Math.max(...daten.laeufe.slice(0, -1).map((x) => x.distanzKm));
      if (neu > weiteste) return { titel: 'Du läufst weiter als je zuvor', text: `Zuletzt ${neu.toLocaleString('de-DE')} km, vorher höchstens ${weiteste.toLocaleString('de-DE')} km.` };
    }
  }
  if (wunsch?.haupt === 'definition' && daten.ganz.trend?.urteil === 'stabil') return { titel: 'Du hältst deine Kraft', text: `Genau das zählt bei der Definition. ${kraft.text}` };
  return kraft;
}

const STAND = { imPlan: ['besser', 'im Zeitplan'], zurueck: ['schlechter', 'hinter dem Zeitplan'], erreicht: ['besser', 'erreicht'] } as const;
export function PlanzielKarte({ plan, wunsch, daten, heute }: { plan: Plan; wunsch: Planwunsch; daten: AnalyseDaten; heute: string }) {
  const profil = useProfil(heute);
  if (!profil) return null;
  const ende = planEnde(plan), zeilen = planstand(plan, daten.sitzungen, daten.uebungen, daten.gewicht);
  const z = zielstand({ wunsch, start: plan.startdatum, ende, heute, zeilen, messwerte: daten.messwerte, laeufe: daten.laeufe });
  const punkte = pruefpunkte({ wunsch, erfahrung: profil.erfahrung, start: plan.startdatum, heute, ganz: daten.ganz, uebungen: daten.uebungen, sitzungen: daten.sitzungen, laeufe: daten.laeufe, messwerte: daten.messwerte, bewegt: bewegungVon(daten, heute) });
  const sollAnteil = z?.soll === undefined ? undefined : Math.min(1, Math.max(0, (z.soll - z.start) / (z.ziel - z.start)));
  return (
    <section className="karte planziel">
      <h2>{HAUPTZIELE[wunsch.haupt].name}</h2>
      {z && (
        <>
          <p className="zielkopf"><b>{z.titel}</b><span className="leise">bis {tagKurz(ende)}</span></p>
          <span className="zielbalken gross" aria-hidden="true"><i style={{ width: `${z.anteil * 100}%` }} />{sollAnteil !== undefined && z.stand !== 'erreicht' && <u style={{ left: `${sollAnteil * 100}%` }} />}</span>
          <p>{z.stand !== 'offen' && <><Marke urteil={STAND[z.stand][0]} text={STAND[z.stand][1]} /><br /></>}<span className="leise">{z.text}</span></p>
        </>
      )}
      <ul className="pruefpunkte">{punkte.map((x) => (
        <li key={x.name} className={x.stand}><Symbol name={x.stand === 'gut' ? 'haken' : x.stand === 'wenig' ? 'achtung' : 'pause'} /><span><b>{x.name}<span>{x.wert}</span></b><span className="leise klein">{x.text}</span></span></li>
      ))}</ul>
    </section>
  );
}
