import { usePlan } from '../bausteine/daten';
import { tagKurz } from '../regeln/datum';
import { SCHWELLEN } from '../regeln/schwellen';
import { GRUENDE, treue } from '../regeln/treue';

const WORT = { erledigt: 'erledigt', verpasst: 'verpasst', entschuldigt: 'krank oder verletzt', ungeklaert: 'Grund fehlt' } as const;

export function Trainingstreue({ heute }: { heute: string }) {
  const stand = usePlan();
  if (!stand?.plan) return null;
  const t = treue({ ...stand, heute });
  if (!t.verlauf.length) return (
    <section className="karte"><h2>Trainingstreue</h2><p className="leise">Nach deiner ersten Einheit siehst du hier, wie oft du deinen Plan einhältst und woran es sonst lag.</p></section>
  );
  const arten = (Object.keys(WORT) as (keyof typeof WORT)[]).filter((s) => t.verlauf.some((x) => x.status === s));
  return (
    <section className="karte treue">
      <h2>Trainingstreue</h2>
      <p className="quote">{t.prozent !== undefined ? <>{t.prozent}<small>%</small></> : <>{t.erledigt}<small>von {t.gezaehlt}</small></>}</p>
      <p className="leise">{t.prozent !== undefined ? `${t.erledigt} von ${t.gezaehlt} Einheiten geschafft.` : `Einheiten geschafft. Die Prozentzahl kommt ab ${SCHWELLEN.einheitenFuerTreue} Einheiten.`}{t.wochenInFolge > 0 ? ` ${t.wochenInFolge === 1 ? 'Eine volle Woche' : `${t.wochenInFolge} volle Wochen in Folge`}.` : ''}</p>
      <div className="striche" role="img" aria-label={arten.map((s) => `${t.verlauf.filter((x) => x.status === s).length} ${WORT[s]}`).join(', ')}>
        {t.verlauf.slice(-48).map(({ einheit, status }) => <i key={einheit.id} className={status} title={`${einheit.titel}, ${tagKurz(einheit.datum)}: ${WORT[status]}`} />)}
      </div>
      <p className="legende leise klein">{arten.map((s) => <span key={s}><i className={s} />{WORT[s]}</span>)}</p>
      {t.gruende.length > 0 && (
        <dl className="liste ausfaelle">
          {t.gruende.map(({ grund, anzahl }) => <div key={grund}><dt>{GRUENDE[grund]}</dt><dd>{anzahl === 1 ? '1 Ausfall' : `${anzahl} Ausfälle`}</dd></div>)}
        </dl>
      )}
    </section>
  );
}
