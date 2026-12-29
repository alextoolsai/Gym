import { Component, type ReactNode } from 'react';

/** Fängt unerwartete Fehler ab, damit nie ein leerer Bildschirm erscheint. */
export class Fehlergrenze extends Component<{ children: ReactNode }, { fehler: boolean }> {
  override state = { fehler: false };
  static getDerivedStateFromError() { return { fehler: true }; }
  override render() {
    if (!this.state.fehler) return this.props.children;
    return (
      <main className="app">
        <h1 className="titel">Die Daten lassen sich gerade nicht öffnen.</h1>
        <section className="karte">
          <p>Deine Trainingsdaten wurden nicht verändert. Lade die App neu. Hilft das nicht, schließe sie ganz und öffne sie wieder. Lösche das App-Symbol nicht, sonst sind auch die Daten weg.</p>
          <button className="knopf" onClick={() => location.reload()}>Neu laden</button>
        </section>
      </main>
    );
  }
}
