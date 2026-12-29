import { useEffect, useLayoutEffect, useRef } from 'react';
import { Buehne, HOEHE, RASTER, type Szene } from './Buehne';

interface Props {
  szene: Szene;
  beschreibung: string;
  /** Gewicht gewählt durch Wischen oder Antippen im Rack oder Block. */
  waehle: (index: number) => void;
  nimmAb: (kg: number) => void;
}

/** 3D-Gerät mit unsichtbarer Wischfläche darüber. Ohne 3D bleiben Wischen, Plus und Minus nutzbar. */
export function GeraeteBuehne({ szene, beschreibung, waehle, nimmAb }: Props) {
  const huelle = useRef<HTMLDivElement>(null);
  const flaeche = useRef<HTMLDivElement>(null);
  const buehne = useRef<Buehne>(undefined);
  const stand = useRef(-1);
  const liste = szene.art === 'langhantel' ? undefined : szene.liste;
  const quer = szene.art === 'kurzhantel';
  const raster = () => RASTER[quer ? 'kurzhantel' : 'block'] * ((huelle.current?.clientHeight ?? HOEHE) / HOEHE);

  const aktuelle = useRef(szene);
  aktuelle.current = szene;

  // Der 3D-Aufbau kann beim ersten Mal dauern. Erst nach dem ersten Bild beginnen, damit die Knöpfe sofort da sind.
  useEffect(() => {
    const h = huelle.current!, dunkel = matchMedia('(prefers-color-scheme: dark)');
    let raeumeAuf = () => {}, warte = 0;
    const bild = requestAnimationFrame(() => { warte = window.setTimeout(() => {
      let b: Buehne;
      try { b = new Buehne(dunkel.matches); } catch { return; }
      buehne.current = b;
      h.prepend(b.canvas);
      const passe = new ResizeObserver(() => b.groesse(h.clientWidth, h.clientHeight));
      const wechsel = () => b.setzeDunkel(dunkel.matches);
      b.groesse(h.clientWidth, h.clientHeight);
      b.zeige(aktuelle.current);
      passe.observe(h);
      dunkel.addEventListener('change', wechsel);
      raeumeAuf = () => { passe.disconnect(); dunkel.removeEventListener('change', wechsel); b.loese(); buehne.current = undefined; };
    }); });
    return () => { cancelAnimationFrame(bild); clearTimeout(warte); raeumeAuf(); };
  }, []);

  const kennung = szene.art === 'langhantel' ? szene.scheiben.join() : `${szene.art}${szene.liste.length}/${szene.index}`;
  useEffect(() => { buehne.current?.zeige(szene); }, [kennung]);

  // Wischfläche nachführen, wenn das Gewicht anders als durch Wischen geändert wurde.
  const index = szene.art === 'langhantel' ? 0 : szene.index;
  const listenart = `${szene.art}${liste?.length}`;
  const letzteListe = useRef('');
  useLayoutEffect(() => {
    if (!flaeche.current || (stand.current === index && letzteListe.current === listenart)) return;
    stand.current = index;
    letzteListe.current = listenart;
    flaeche.current[quer ? 'scrollLeft' : 'scrollTop'] = index * raster();
  }, [index, listenart]);

  function gewischt() {
    const f = flaeche.current;
    if (!f || !liste) return;
    const p = Math.max(0, Math.min(liste.length - 1, f[quer ? 'scrollLeft' : 'scrollTop'] / raster())), i = Math.round(p);
    buehne.current?.folge(p);
    if (i !== stand.current) { stand.current = i; waehle(i); }
  }
  function getippt(e: React.MouseEvent) {
    if (!liste) {
      const kg = buehne.current?.triff(e.clientX, e.clientY);
      if (kg) nimmAb(kg);
      return;
    }
    const r = huelle.current!.getBoundingClientRect();
    const versatz = quer ? e.clientX - r.left - r.width / 2 : e.clientY - r.top - r.height / 2;
    const i = Math.max(0, Math.min(liste.length - 1, stand.current + Math.round(versatz / raster())));
    flaeche.current?.scrollTo({ [quer ? 'left' : 'top']: i * raster(), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  return (
    <div ref={huelle} className={`buehne ${szene.art}`} role="img" aria-label={beschreibung} onClick={getippt}>
      {liste && (
        <div key={listenart} ref={flaeche} className={`wischen ${quer ? 'quer' : 'hoch'}`} onScroll={gewischt}>
          {liste.map((kg) => <i key={kg} />)}
        </div>
      )}
    </div>
  );
}
