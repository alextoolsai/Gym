import { db } from '../db/db';
import { startePlan } from '../db/training';
import { montagVon, plusTage, tagKurz, wochentag } from '../regeln/datum';

export function PlanStart({ heute, erstelle }: { heute: string; erstelle: () => void }) {
  const montag = montagVon(heute), naechster = plusTage(montag, 7);
  const starte = (ab: string) => void startePlan(db, ab, new Date());
  return (
    <section className="karte">
      <h2>Dein 12-Wochen-Plan</h2>
      <p className="leise">Drei Krafteinheiten und ein lockerer Lauf pro Woche, mittwochs eine freiwillige Zusatzeinheit. Woche 4, 8 und 12 sind leichter.</p>
      <button className="knopf" onClick={() => starte(montag)}>{wochentag(heute) ? 'Diese Woche starten' : 'Heute starten'}</button>
      <button className="knopf zweit" onClick={() => starte(naechster)}>Ab Montag, {tagKurz(naechster)}</button>
      <button className="textknopf" onClick={erstelle}>Eigene Ziele wählen</button>
    </section>
  );
}
