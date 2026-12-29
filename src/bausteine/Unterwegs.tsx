import { db, setzeEinstellung } from '../db/db';
import { useEinstellungen } from './daten';

/** Ersetzt beim Start alle Übungen durch solche ohne Geräte. Bleibt an, bis du ihn ausschaltest. */
export function Unterwegs() {
  const e = useEinstellungen();
  if (!e) return null;
  return (
    <div className="zeile unterwegs"><span id="unterwegs">Unterwegs, ohne Geräte</span>
      <button className="schalter" role="switch" aria-labelledby="unterwegs" aria-checked={e.unterwegs} onClick={() => void setzeEinstellung(db, 'unterwegs', !e.unterwegs)}><i /></button></div>
  );
}
