import { useState } from 'react';
import { db } from '../db/db';
import { startePlan } from '../db/training';
import { montagVon, plusTage, tagKurz, wochentag } from '../regeln/datum';

export function PlanStart({ heute, erstelle }: { heute: string; erstelle: () => void }) {
  const [fertig, setzeFertig] = useState(false);
  const montag = montagVon(heute), naechster = plusTage(montag, 7);
  const starte = (ab: string) => void startePlan(db, ab, new Date());
  return (
    <section className="karte">
      <h2>Dein Trainingsplan</h2>
      <p className="leise">Ein paar Fragen zu Ziel, Erfahrung und Zeit, dann steht dein Plan mit passenden Übungen und Startgewichten. Du kannst alles ändern oder ihn ganz selbst zusammenstellen.</p>
      <button className="knopf" onClick={erstelle}>Plan erstellen</button>
      <button className="textknopf" aria-expanded={fertig} onClick={() => setzeFertig(!fertig)}>Fertigen Plan nehmen</button>
      {fertig && (
        <>
          <p className="leise">Rücken, Haltung und Beine: 12 Wochen, drei Krafteinheiten und ein lockerer Lauf pro Woche, mittwochs eine freiwillige Zusatzeinheit.</p>
          <button className="knopf zweit" onClick={() => starte(montag)}>{wochentag(heute) ? 'Diese Woche starten' : 'Heute starten'}</button>
          <button className="knopf zweit" onClick={() => starte(naechster)}>Ab Montag, {tagKurz(naechster)}</button>
        </>
      )}
    </section>
  );
}
