import { SCHWELLEN } from '../regeln/schwellen';

// Rechte Körperhälfte, x = 0 ist die Mitte. Die linke Hälfte entsteht durch Spiegeln.
const UMRISS = 'M0 42H8C8 50 12 55 22 58C32 60 42 64 46 76C50 88 50 102 52 114C55 126 59 142 62 162C64 172 66 180 67 190C67 200 63 207 59 206C55 204 54 196 54 188C53 176 49 164 45 150C41 138 39 128 37 112C36 104 35 100 34 98C34 114 29 128 28 142C28 154 33 162 35 174C38 196 35 222 29 244C32 260 31 280 25 298C22 310 21 318 22 324C26 330 27 336 22 337H11C8 336 9 326 10 318C9 300 8 284 10 268C10 258 10 250 9 242C6 226 3 206 1.500 192H0Z';
const MUSKELN: { vorne: Record<string, string>; hinten: Record<string, string> } = {
  vorne: {
    Schultern: 'M25 61C35 61 43 67 45 80C46 88 45 93 43 96C38 88 32 77 25 69Z',
    Brust: 'M2 68C10 64 21 65 27 72C33 81 34 89 30 94C20 101 8 100 2 95Z',
    Bizeps: 'M37 97C43 98 47 104 49 114C50 122 48 128 45 129C40 123 37 110 37 97Z',
    Bauch: 'M1.500 101C7 104 12 104 16 103C17 120 16 140 13 157C9 167 5 173 1.500 176Z',
    'Seitlicher Rumpf': 'M19 103C24 102 28 100 31 98C31 114 26 128 25 142C25 151 28 157 30 164C25 162 20 159 16 157C19 140 20 120 19 103Z',
    Hüftbeuger: 'M17 161C21 162 26 165 30 168C31 171 30 172 28 171C22 169 17 170 13 174C14 169 16 165 17 161Z',
    'Oberschenkel vorne': 'M15 177C21 171 30 171 32.500 180C35 202 32 224 26 240C21 244 16 243 14 238C11 222 10 196 15 177Z',
    'Oberschenkel innen': 'M3 190C6 184 9 180 12 178C9 196 9 216 12 236C9 232 6 214 3 190Z',
    Unterarme: 'M46 131C51 133 55 140 58 152C60 164 60 174 58 181C54 178 49 160 46 148C44 140 44 134 46 131Z',
  },
  hinten: {
    'Oberer Rücken': 'M1.500 50C7 55 15 59 23 62C26 72 22 84 14 96C10 102 5 108 1.500 113Z',
    'Hintere Schulter': 'M27 62C36 62 43 68 45 80C46 86 45 90 44 92C40 90 36 88 32 84C28 78 26 70 27 62Z',
    Trizeps: 'M36 91C42 92 46 98 49 111C51 120 49 127 46 129C41 122 37 108 36 91Z',
    Latissimus: 'M26 85C30 87 32 90 33 94C33 110 28 126 24 137C17 131 9 123 5 115C13 107 21 97 26 85Z',
    'Unterer Rücken': 'M1.500 118C8 125 15 133 23 141C23 148 21 154 15 158C10 159 5 161 1.500 163Z',
    'Gesäß': 'M1.500 167C10 160 26 160 32 171C35 185 31 195 21 197C12 198 5 196 1.500 189Z',
    'Beinrückseite': 'M8 203C16 205 27 203 34 197C35 215 31 232 26 243C21 241 15 241 11 243C8 230 6 216 8 203Z',
    Unterarme: 'M47 131C52 133 56 140 59 152C61 164 61 174 59 181C55 178 50 160 47 148C45 140 45 134 47 131Z',
    Waden: 'M12 252C17 248 24 249 27 255C30 271 26 288 21 298C15 296 11 278 12 252Z',
  },
};
const stufe = (saetze: number) => SCHWELLEN.figurStufen.filter((g) => saetze >= g).length;
const [, B, C] = SCHWELLEN.figurStufen;

/** Zum Auswählen: Es zählt der Muskel unter dem Finger, sonst der nächste. Die Knöpfe darunter können dasselbe. */
export function Muskelwahl({ gewaehlt, waehle }: { gewaehlt: string | undefined; waehle: (m: string) => void }) {
  const treffe = (e: React.MouseEvent<HTMLDivElement>) => {
    const direkt = (e.target as Element).getAttribute('data-muskel');
    const abstand = (p: Element) => { const r = p.getBoundingClientRect(); return Math.hypot(r.left + r.width / 2 - e.clientX, r.top + r.height / 2 - e.clientY); };
    const naechster = [...e.currentTarget.querySelectorAll('[data-muskel]')].map((p) => [abstand(p), p] as const).sort((a, b) => a[0] - b[0])[0];
    const m = direkt ?? (naechster && naechster[0] < 40 ? naechster[1].getAttribute('data-muskel') : null);
    if (m) waehle(m);
  };
  return <div className="figur waehlbar" onClick={treffe}><Koerper klasse={(m) => (m === gewaehlt ? 's3' : 's0')} /></div>;
}

function Koerper({ klasse }: { klasse: (m: string) => string }) {
  return (['vorne', 'hinten'] as const).map((seite) => (
    <svg key={seite} viewBox="-72 0 144 342" aria-hidden="true">
      <ellipse className="umriss" cy="23" rx="13.500" ry="17.500" />
      {[1, -1].map((s) => (
        <g key={s} transform={`scale(${s} 1)`}>
          <path className="umriss" d={UMRISS} />
          {Object.entries(MUSKELN[seite]).map(([m, d]) => <path key={m} data-muskel={m} className={`muskel ${klasse(m)}`} d={d} />)}
        </g>
      ))}
    </svg>
  ));
}

/** Körper von vorn und hinten. Je kräftiger die Farbe, desto mehr Sätze in den letzten 7 Tagen. */
export function Figur({ saetze }: { saetze: ReadonlyMap<string, number> }) {
  const alle = Object.keys({ ...MUSKELN.vorne, ...MUSKELN.hinten });
  const trainiert = alle.filter((m) => stufe(saetze.get(m) ?? 0) > 0);
  return (
    <figure className="figur">
      <div role="img" aria-label={trainiert.length ? `Trainiert: ${trainiert.join(', ')}` : 'Noch kein Muskel trainiert'}>
        <Koerper klasse={(m) => `s${stufe(saetze.get(m) ?? 0)}`} />
      </div>
      <figcaption className="legende leise klein">
        {['keine', `unter ${B}`, `${B} bis ${C! - 1}`, `ab ${C} Sätze`].map((t, i) => <span key={t}><i className={`s${i}`} />{t}</span>)}
      </figcaption>
    </figure>
  );
}
