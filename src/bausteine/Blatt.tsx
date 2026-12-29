import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Symbol } from './Symbol';

/** Eigener Bildschirm für mehrere Schritte, mit Fortschritt oben und festem Knopf unten. */
export function Vollbild({ titel, schritt, anzahl, zurueck, schliesse, fuss, children }: {
  titel: string; schritt: number; anzahl: number; zurueck?: (() => void) | undefined; schliesse: () => void; fuss: ReactNode; children: ReactNode;
}) {
  const d = useRef<HTMLDialogElement>(null), inhalt = useRef<HTMLDivElement>(null), id = useId();
  useEffect(() => {
    const e = d.current!;
    if (!e.open) e.showModal();
    e.focus();
    return () => e.close();
  }, []);
  useEffect(() => { inhalt.current?.scrollTo(0, 0); }, [schritt]);
  return (
    <dialog ref={d} className="voll" tabIndex={-1} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); if (e.target === d.current) (zurueck ?? schliesse)(); }}>
      <header>
        {zurueck ? <button className="rund" aria-label="Zurück" onClick={zurueck}><Symbol name="zurueck" /></button> : <span />}
        <div className="etappen" role="img" aria-label={`Schritt ${schritt} von ${anzahl}`}>{Array.from({ length: anzahl }, (_, i) => <i key={i} className={i < schritt ? 'an' : undefined} />)}</div>
        <button className="rund" aria-label="Schließen" onClick={schliesse}><Symbol name="zu" /></button>
      </header>
      <div className="inhalt" ref={inhalt} key={schritt}><h1 className="titel" id={id}>{titel}</h1>{children}</div>
      <footer>{fuss}</footer>
    </dialog>
  );
}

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
