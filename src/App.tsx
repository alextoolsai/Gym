import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Symbol } from './bausteine/Symbol';
import { useHeute } from './bausteine/daten';
import { db, leseEinstellung } from './db/db';
import { legeUebungenAn, starteWorkout } from './db/training';
import { AusfallBlatt, Pflichtabfrage } from './bereiche/Ausfall';
import { richteEinenLaufEin, richteJahreswechselEin, richteProfilEin, richteRueckenstartEin } from './db/uebergang';
import { Analyse } from './bereiche/Analyse';
import { Bearbeiten } from './bereiche/Bearbeiten';
import { Einheit } from './bereiche/Einheit';
import { Heute } from './bereiche/Heute';
import { LaufEingabe } from './bereiche/LaufEingabe';
import { Mehr } from './bereiche/Mehr';
import { Plan } from './bereiche/Plan';
import { Planer } from './bereiche/Planer';
import { Uebungen } from './bereiche/Uebungen';
import type { Planeinheit } from './db/typen';
import type { Aktionen, Analysebereich, Bereich } from './bereiche/typen';

// Die 3D-Geräte laden erst mit dem Workout, damit die App schnell startet.
const ladeWorkout = () => import('./bereiche/Workout');
const Workout = lazy(ladeWorkout);

const BEREICHE: [Bereich, string][] = [['heute', 'Heute'], ['plan', 'Plan'], ['uebungen', 'Übungen'], ['analyse', 'Analyse'], ['mehr', 'Mehr']];
const ausAdresse = (): Bereich => BEREICHE.find(([b]) => `#${b}` === location.hash)?.[0] ?? 'heute';

export function App() {
  const [bereich, setzeBereich] = useState<Bereich>(ausAdresse);
  const [analyse, setzeAnalyse] = useState<Analysebereich>('ganz');
  const [offlineBereit, setzeOfflineBereit] = useState(false);
  const [workoutId, setzeWorkoutId] = useState<string>();
  const [einheitId, setzeEinheitId] = useState<string>();
  const [laufEingabe, setzeLaufEingabe] = useState<Parameters<Aktionen['trageLaufEin']>[0]>();
  const [ausfall, setzeAusfall] = useState<{ einheit?: Planeinheit }>();
  const [bearbeitung, setzeBearbeitung] = useState<Parameters<Aktionen['bearbeite']>[0]>();
  const [planer, setzePlaner] = useState(false);
  const [bereit, setzeBereit] = useState(false);
  const heute = useHeute();
  const inhalt = useRef<HTMLElement>(null);
  const { needRefresh: [neueVersion], updateServiceWorker } = useRegisterSW();

  useEffect(() => {
    void legeUebungenAn(db)
      .then(() => richteJahreswechselEin(db, new Date()))
      .then(() => richteRueckenstartEin(db, new Date()))
      .then(() => richteEinenLaufEin(db))
      .then(() => richteProfilEin(db))
      .catch(() => {})
      // Erst nach den Umstellungen nach verpassten Einheiten fragen.
      .finally(() => setzeBereit(true));
    const vorladen = setTimeout(() => void ladeWorkout().catch(() => {}), 1500);
    const wechsel = () => setzeBereich(ausAdresse());
    addEventListener('hashchange', wechsel);
    // Bittet das Gerät, die Trainingsdaten nicht automatisch aufzuräumen.
    void navigator.storage?.persist?.().catch(() => {});
    void navigator.serviceWorker?.ready.then(() => setzeOfflineBereit(true));
    return () => { clearTimeout(vorladen); removeEventListener('hashchange', wechsel); };
  }, []);

  function gehe(b: Bereich) {
    history.replaceState(null, '', `#${b}`);
    setzeBereich(b);
    inhalt.current?.scrollTo(0, 0);
  }

  const aktionen: Aktionen = {
    gehe,
    starte: (e) => {
      if (e.lauf) { setzeEinheitId(undefined); setzeLaufEingabe({ einheit: e }); return; }
      void leseEinstellung(db, 'unterwegs').then((unterwegs) => starteWorkout(db, e, new Date(), !!unterwegs)).then(aktionen.setzeFort);
    },
    setzeFort: (id) => { setzeEinheitId(undefined); setzeWorkoutId(id); },
    zeigeEinheit: setzeEinheitId,
    trageLaufEin: (v) => { setzeEinheitId(undefined); setzeLaufEingabe(v); },
    bearbeite: (v) => { setzeEinheitId(undefined); setzeBearbeitung(v); },
    erstellePlan: () => setzePlaner(true),
    trageAusfallEin: (einheit) => { setzeEinheitId(undefined); setzeAusfall(einheit ? { einheit } : {}); },
  };

  if (workoutId) return <Suspense fallback={<div className="workout" />}><Workout id={workoutId} schliesse={() => setzeWorkoutId(undefined)} /></Suspense>;
  return (
    <>
      <main className="app" ref={inhalt}>
        {neueVersion && (
          <aside className="karte hinweis"><p>Eine neue Version ist da.</p><button onClick={() => void updateServiceWorker(true)}>Aktualisieren</button></aside>
        )}
        <div className="bereich" key={bereich}>
          {bereich === 'heute' && <Heute {...aktionen} heute={heute} zeigeAnalyse={(k) => { setzeAnalyse(k); gehe('analyse'); }} />}
          {bereich === 'plan' && <Plan {...aktionen} heute={heute} />}
          {bereich === 'uebungen' && <Uebungen />}
          {bereich === 'analyse' && <Analyse heute={heute} bereich={analyse} setzeBereich={setzeAnalyse} oeffneLauf={(lauf) => aktionen.trageLaufEin({ lauf })} />}
          {bereich === 'mehr' && <Mehr offlineBereit={offlineBereit} />}
        </div>
      </main>
      <nav className="leiste" aria-label="Bereiche">
        {BEREICHE.map(([b, name]) => (
          <button key={b} aria-current={b === bereich ? 'page' : undefined} onClick={() => gehe(b)}><Symbol name={b} />{name}</button>
        ))}
      </nav>
      {einheitId && <Einheit {...aktionen} heute={heute} key={einheitId} id={einheitId} schliesse={() => setzeEinheitId(undefined)} />}
      {ausfall && <AusfallBlatt {...ausfall} heute={heute} schliesse={() => setzeAusfall(undefined)} />}
      {bearbeitung && <Bearbeiten {...bearbeitung} heute={heute} schliesse={() => setzeBearbeitung(undefined)} />}
      {planer && <Planer heute={heute} schliesse={() => setzePlaner(false)} />}
      {bereit && !planer && !bearbeitung && !einheitId && !laufEingabe && !ausfall && <Pflichtabfrage {...aktionen} heute={heute} />}
      {laufEingabe && <LaufEingabe {...laufEingabe} heute={heute} schliesse={() => setzeLaufEingabe(undefined)} />}
    </>
  );
}
