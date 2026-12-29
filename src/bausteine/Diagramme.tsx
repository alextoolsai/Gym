import type { Trend } from '../regeln/analyse';
import { tageZwischen, tagKurz } from '../regeln/datum';
import { zahl } from '../regeln/text';
import { Symbol, type SymbolName } from './Symbol';

const ZEICHEN: Record<Trend['urteil'], SymbolName> = { besser: 'hoch', stabil: 'minus', schlechter: 'runter' };
/** Urteil immer mit Symbol und Text, nie nur über die Farbe. */
export function Marke({ urteil, text }: { urteil: Trend['urteil']; text: string }) {
  return <span className={`marke ${urteil}`}><Symbol name={ZEICHEN[urteil]} />{text}</span>;
}
export const prozentText = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${zahl(Math.abs(n), Math.abs(n) < 10 ? 1 : 0)} %`;

export interface Punkt { id: string; datum: string; wert: number; /** Zählt nicht für den Trend, wird hohl gezeichnet. */ hohl?: boolean }
const B = 340, H = 170, RAND = 14;

/** Verlauf über die Zeit. Antippen wählt den nächsten Punkt. */
export function Linie({ punkte, einheit, gewaehlt, waehle, name }: { punkte: Punkt[]; einheit: (n: number) => string; gewaehlt?: string | undefined; waehle: (id: string) => void; name: string }) {
  const w = punkte.map((p) => p.wert), min = Math.min(...w), max = Math.max(...w), luft = Math.max((max - min) * 0.15, max * 0.02, 0.5);
  const erster = punkte[0]!, letzter = punkte.at(-1)!, tage = tageZwischen(erster.datum, letzter.datum);
  const x = (p: Punkt) => (tage ? RAND + (tageZwischen(erster.datum, p.datum) / tage) * (B - 2 * RAND) : B / 2);
  const y = (n: number) => H - RAND - ((n - min + luft) / (max - min + 2 * luft)) * (H - 2 * RAND);
  const linie = punkte.filter((p) => !p.hohl);
  return (
    <div className="linie">
      <svg viewBox={`0 0 ${B} ${H}`} role="img" aria-label={`${name}: von ${einheit(erster.wert)} am ${tagKurz(erster.datum)} auf ${einheit(letzter.wert)} am ${tagKurz(letzter.datum)}`}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect(), hier = ((e.clientX - r.left) / r.width) * B;
          waehle(punkte.reduce((a, p) => (Math.abs(x(p) - hier) < Math.abs(x(a) - hier) ? p : a)).id);
        }}>
        <path className="grundlinie" d={`M0 ${H - 1}H${B}`} />
        {punkte.filter((p) => p.id === gewaehlt).map((p) => <path key={p.id} className="lot" d={`M${x(p)} 0V${H}`} />)}
        <path className="kurve" d={linie.map((p, i) => `${i ? 'L' : 'M'}${x(p)} ${y(p.wert)}`).join('')} />
        {punkte.map((p) => <circle key={p.id} className={p.hohl ? 'hohl' : undefined} cx={x(p)} cy={y(p.wert)} r={p.id === gewaehlt ? 7 : 4.5} />)}
      </svg>
      <p className="leise klein"><span>{tagKurz(erster.datum)}</span>{tage > 0 && <span>{tagKurz(letzter.datum)}</span>}</p>
    </div>
  );
}

/** Säulen je Woche, die laufende zuletzt. */
export function Wochensaeulen({ werte, name, text, hoechstens }: { werte: number[]; name: string; text: (n: number) => string; hoechstens?: number }) {
  const max = hoechstens ?? Math.max(...werte, 1);
  return (
    <div className="saeulen" role="img" aria-label={`${name}, letzte ${werte.length} Wochen: ${werte.map(text).join(', ')}`}>
      {werte.map((n, i) => <i key={i} className={n ? undefined : 'null'} style={{ height: n ? `${Math.max(8, (n / max) * 100)}%` : undefined }} />)}
    </div>
  );
}

/** Lage auf einer Skala mit Stufen. */
export function Skala({ grenzen, von, bis, wert, stufe }: { grenzen: readonly number[]; von: number; bis: number; wert: number; stufe: number }) {
  const kanten = [von, ...grenzen, bis], ort = (n: number) => ((Math.min(bis, Math.max(von, n)) - von) / (bis - von)) * 100;
  return (
    <div className="skala" aria-hidden="true">
      <div className="stufenband">{kanten.slice(1).map((k, i) => <i key={k} className={i === stufe ? 'hier' : undefined} style={{ flexGrow: k - kanten[i]! }} />)}</div>
      <b style={{ left: `${ort(wert)}%` }} />
      <p className="leise klein">{grenzen.map((g, i) => (i === 0 || ort(g) - ort(grenzen[i - 1]!) > 9) && <span key={g} style={{ left: `${ort(g)}%` }}>{zahl(g)}</span>)}</p>
    </div>
  );
}

/** Fortschritt bis zu einem Ziel. */
export function Balken({ name, wert, ziel, einheit }: { name: string; wert: number; ziel: number; einheit: string }) {
  return (
    <div className="balken">
      <p><span>{name}</span><span className="leise">{zahl(wert)} {einheit}, empfohlen {zahl(ziel)}</span></p>
      <div aria-hidden="true"><i style={{ width: `${Math.min(100, (wert / ziel) * 100)}%` }} /></div>
    </div>
  );
}
