export function Uebungen() {
  return (
    <>
      <h1 className="titel">Noch keine Übungen.</h1>
      <section className="karte mitte">
        <svg className="bild" viewBox="0 0 340 190" fill="none" aria-hidden="true">
          <path d="M20 104h300" stroke="var(--text-leise)" strokeWidth="6" strokeLinecap="round" />
          {[[62, 116], [84, 92], [103, 64]].map(([x, h]) => (
            <g key={x} fill="currentColor">
              <rect x={x} y={104 - h! / 2} width="17" height={h} rx="7" opacity={h! / 116} />
              <rect x={323 - x!} y={104 - h! / 2} width="17" height={h} rx="7" opacity={h! / 116} />
            </g>
          ))}
        </svg>
        <h2>Deine Übungen kommen hierher</h2>
        <p className="leise">Mit Suche, Körperfigur und kurzer Anleitung zu jeder Übung.</p>
      </section>
    </>
  );
}
