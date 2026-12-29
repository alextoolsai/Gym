import { useEffect, useRef, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Symbol } from './bausteine/Symbol';
import { Analyse } from './bereiche/Analyse';
import { Heute } from './bereiche/Heute';
import { Mehr } from './bereiche/Mehr';
import { Plan } from './bereiche/Plan';
import { Uebungen } from './bereiche/Uebungen';
import type { Bereich, Koerperbereich } from './bereiche/typen';

const BEREICHE: [Bereich, string][] = [['heute', 'Heute'], ['plan', 'Plan'], ['uebungen', 'Übungen'], ['analyse', 'Analyse'], ['mehr', 'Mehr']];
const ausAdresse = (): Bereich => BEREICHE.find(([b]) => `#${b}` === location.hash)?.[0] ?? 'heute';

export function App() {
  const [bereich, setzeBereich] = useState<Bereich>(ausAdresse);
  const [koerper, setzeKoerper] = useState<Koerperbereich>('beine');
  const [offlineBereit, setzeOfflineBereit] = useState(false);
  const inhalt = useRef<HTMLElement>(null);
  const { needRefresh: [neueVersion], updateServiceWorker } = useRegisterSW();

  useEffect(() => {
    const wechsel = () => setzeBereich(ausAdresse());
    addEventListener('hashchange', wechsel);
    // Bittet das Gerät, die Trainingsdaten nicht automatisch aufzuräumen.
    void navigator.storage?.persist?.().catch(() => {});
    void navigator.serviceWorker?.ready.then(() => setzeOfflineBereit(true));
    return () => removeEventListener('hashchange', wechsel);
  }, []);

  function gehe(b: Bereich) {
    history.replaceState(null, '', `#${b}`);
    setzeBereich(b);
    inhalt.current?.scrollTo(0, 0);
  }

  return (
    <>
      <main className="app" ref={inhalt}>
        {neueVersion && (
          <aside className="karte hinweis"><p>Eine neue Version ist da.</p><button onClick={() => void updateServiceWorker(true)}>Aktualisieren</button></aside>
        )}
        <div className="bereich" key={bereich}>
          {bereich === 'heute' && <Heute gehe={gehe} zeigeAnalyse={(k) => { setzeKoerper(k); gehe('analyse'); }} />}
          {bereich === 'plan' && <Plan />}
          {bereich === 'uebungen' && <Uebungen />}
          {bereich === 'analyse' && <Analyse koerper={koerper} setzeKoerper={setzeKoerper} />}
          {bereich === 'mehr' && <Mehr offlineBereit={offlineBereit} />}
        </div>
      </main>
      <nav className="leiste" aria-label="Bereiche">
        {BEREICHE.map(([b, name]) => (
          <button key={b} aria-current={b === bereich ? 'page' : undefined} onClick={() => gehe(b)}><Symbol name={b} />{name}</button>
        ))}
      </nav>
    </>
  );
}
