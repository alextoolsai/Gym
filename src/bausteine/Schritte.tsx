import { Symbol } from './Symbol';

/** Zeile mit Minus, Wert und Plus. */
export function Schritte({ name, text, aendere }: { name: string; text: string; aendere: (r: 1 | -1) => void }) {
  return (
    <div className="zeile"><span>{name}</span><div className="stufen">
      <button aria-label={`${name}: weniger`} onClick={() => aendere(-1)}><Symbol name="minus" /></button><output>{text}</output>
      <button aria-label={`${name}: mehr`} onClick={() => aendere(1)}><Symbol name="plus" /></button>
    </div></div>
  );
}
