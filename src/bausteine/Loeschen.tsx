import { useState } from 'react';

/** Löschen immer in zwei Schritten. */
export function Loeschen({ was, loesche }: { was: string; loesche: () => void }) {
  const [sicher, setze] = useState(false);
  return sicher ? (
    <div className="meldung fehler loeschen">
      <p>{was} endgültig löschen? Das lässt sich nicht rückgängig machen.</p>
      <div className="nebeneinander"><button className="knopf zweit" onClick={() => setze(false)}>Behalten</button><button className="knopf warnung" onClick={loesche}>Löschen</button></div>
    </div>
  ) : <button className="textknopf" onClick={() => setze(true)}>{was} löschen</button>;
}
