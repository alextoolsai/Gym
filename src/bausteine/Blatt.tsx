import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Symbol } from './Symbol';

/** Karte, die von unten hereinkommt. Schließt über das Kreuz, Antippen daneben oder die Esc-Taste. Ohne `schliesse` ist eine Antwort Pflicht. */
export function Blatt({ titel, schliesse, children }: { titel: string; schliesse?: () => void; children: ReactNode }) {
  const d = useRef<HTMLDialogElement>(null), id = useId();
  useEffect(() => {
    const e = d.current!;
    if (!e.open) e.showModal();
    e.focus();
    return () => e.close();
  }, []);
  return (
    <dialog ref={d} tabIndex={-1} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); schliesse?.(); }}
      onClick={(e) => { if (e.target === d.current) schliesse?.(); }}>
      <div className="blatt">
        <header><h2 id={id}>{titel}</h2>{schliesse && <button className="rund" aria-label="Schließen" onClick={schliesse}><Symbol name="zu" /></button>}</header>
        {children}
      </div>
    </dialog>
  );
}
