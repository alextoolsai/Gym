const TAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

export function Plan() {
  const heute = new Date();
  const index = (heute.getDay() + 6) % 7;
  const woche = TAGE.map((name, i) => ({ name, datum: new Date(heute.getFullYear(), heute.getMonth(), heute.getDate() - index + i) }));
  return (
    <>
      <h1 className="titel">Diese Woche ist noch frei.</h1>
      <section className="karte">
        <ul className="woche">
          {woche.map(({ name, datum }, i) => (
            <li key={name} aria-current={i === index ? 'date' : undefined}>{name}<span>{datum.getDate()}</span></li>
          ))}
        </ul>
        <h2>Kein Trainingsplan</h2>
        <p className="leise">Hier erscheinen deine Kraft- und Laufeinheiten. Du kannst sie dann auf andere Tage schieben.</p>
      </section>
    </>
  );
}
