import { useUebungen } from '../bausteine/daten';
import { Symbol } from '../bausteine/Symbol';
import { GRUPPEN } from '../daten/uebungen';
import type { Uebung } from '../db/typen';

/** Liste zum Auswählen. Beim Tauschen stehen Übungen für denselben Muskelbereich oben. */
export function Uebungswahl({ statt, ohne, waehle }: { statt?: Uebung | undefined; ohne: string[]; waehle: (u: Uebung) => void }) {
  const uebungen = useUebungen();
  if (!uebungen) return null;
  const frei = [...uebungen.values()].filter((u) => !ohne.includes(u.id)).sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const passt = (g: (typeof GRUPPEN)[number]) => !!statt && g[1].includes(statt.muskelgruppen[0]!);
  const gruppen = [...GRUPPEN].sort((a, b) => Number(passt(b)) - Number(passt(a)));
  return (
    <div className="uebungswahl">
      {gruppen.map((g) => {
        const liste = frei.filter((u) => g[1].includes(u.muskelgruppen[0]!));
        return liste.length > 0 && (
          <section key={g[0]}>
            <h3>{g[0]}{passt(g) ? ', gleicher Bereich' : ''}</h3>
            <ul>{liste.map((u) => <li key={u.id}><button className="eintrag" onClick={() => waehle(u)}><span><b>{u.name}</b><span className="leise">{u.muskelgruppen[0]}, {u.equipment[0]}</span></span><Symbol name="plus" /></button></li>)}</ul>
          </section>
        );
      })}
    </div>
  );
}
