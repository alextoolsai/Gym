import type { Taste } from '../regeln/eingabe';
import { Symbol } from './Symbol';

const TASTEN: Taste[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'weg'];
export function Tasten({ tippe, komma = true }: { tippe: (t: Taste) => void; komma?: boolean }) {
  return (
    <div className="tasten">
      {TASTEN.map((t) => t === ',' && !komma ? <span key={t} /> : (
        <button key={t} aria-label={t === 'weg' ? 'Löschen' : t === ',' ? 'Komma' : undefined} onClick={() => tippe(t)}>{t === 'weg' ? <Symbol name="weg" /> : t}</button>
      ))}
    </div>
  );
}
