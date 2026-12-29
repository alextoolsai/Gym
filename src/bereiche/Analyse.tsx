import { SCHWELLEN } from '../regeln/schwellen';
import { Trainingstreue } from './Trainingstreue';
import { KOERPERBEREICHE, type Koerperbereich } from './typen';

export function Analyse({ heute, koerper, setzeKoerper }: { heute: string; koerper: Koerperbereich; setzeKoerper: (k: Koerperbereich) => void }) {
  const einheiten = SCHWELLEN.einheitenJeVergleich * 2;
  return (
    <>
      <div className="wahl" role="group" aria-label="Bereich">
        {(Object.keys(KOERPERBEREICHE) as Koerperbereich[]).map((k) => (
          <button key={k} aria-pressed={k === koerper} onClick={() => setzeKoerper(k)}>{KOERPERBEREICHE[k]}</button>
        ))}
      </div>
      <h1 className="titel mitte">{KOERPERBEREICHE[koerper]}: noch zu wenig Daten</h1>
      <section className="karte">
        <svg className="bild" viewBox="0 0 340 190" fill="none" aria-hidden="true">
          <path d="M10 160h320" stroke="var(--linie)" strokeWidth="1.5" />
          {Array.from({ length: koerper === 'laufen' ? SCHWELLEN.laeufeFuerVergleich : einheiten }, (_, i, n = koerper === 'laufen' ? SCHWELLEN.laeufeFuerVergleich : einheiten) => {
            const t = i / (n - 1);
            return <circle key={`${koerper}${i}`} cx={34 + t * 272} cy={96} r="9" stroke="currentColor" strokeWidth="2.5" />;
          })}
        </svg>
        <p>{koerper === 'laufen'
          ? `Ab ${SCHWELLEN.laeufeFuerVergleich} Läufen derselben Art siehst du hier, ob du schneller wirst.`
          : `Ab ${einheiten} Einheiten einer Übung siehst du hier, ob du stärker wirst.`}</p>
      </section>
      <Trainingstreue heute={heute} />
    </>
  );
}
