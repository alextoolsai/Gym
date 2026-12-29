import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ersterEintrag, GymDatenbank, leseEinstellung, SCHEMA_V1, setzeEinstellung } from './db';
import { dateiname, erstelleSicherung, leseSicherung, SicherungsFehler, spieleEin } from './sicherung';

let a: GymDatenbank;
let b: GymDatenbank;
let nr = 0;
beforeEach(() => { a = new GymDatenbank(`a${++nr}`); b = new GymDatenbank(`b${nr}`); });
afterEach(async () => { await a.delete(); await b.delete(); });

const JETZT = new Date('2026-12-29T20:00:00Z');

async function fuelle(db: GymDatenbank) {
  await db.workouts.add({ id: 'w1', datum: '2026-12-22', begonnenAm: '2026-12-22T17:00:00Z', status: 'abgeschlossen', unterwegs: false, leichtereWoche: false, titel: 'Kraft A', uebungen: [], position: 0, notiz: 'Größe „ä“' });
  await db.saetze.add({ id: 's1', workoutId: 'w1', uebungId: 'u1', nummer: 1, gewichtKg: 61.7, wiederholungen: 8, reserve: 2, gespeichertAm: '2026-12-22T17:05:00Z' });
  await db.laeufe.add({ id: 'l1', datum: '2026-12-24', typ: 'tempo', distanzKm: 8, dauerSek: 2816, paceSekProKm: 352, test: false });
  await db.messwerte.add({ id: 'm1', datum: '2026-12-20', art: 'seitenfoto', foto: new Blob([new Uint8Array([0, 128, 255, 10])], { type: 'image/jpeg' }) });
  await setzeEinstellung(db, 'stangeKg', 15);
}

describe('Datenbank', () => {
  it('ändert Version 1 nie (sonst neue Version mit Migration anlegen)', () => {
    expect(SCHEMA_V1).toMatchInlineSnapshot(`
      {
        "einstellungen": "id",
        "laeufe": "id, datum, typ",
        "messwerte": "id, datum, art",
        "plaene": "id, startdatum",
        "planeinheiten": "id, planId, [planId+woche]",
        "saetze": "id, workoutId, uebungId, [workoutId+uebungId]",
        "uebungen": "id, name, art, *muskelgruppen",
        "workouts": "id, datum, status, planeinheitId",
        "ziele": "id, rang",
      }
    `);
  });
  it('findet den ältesten Trainingseintrag', async () => {
    expect(await ersterEintrag(a)).toBeUndefined();
    await fuelle(a);
    expect(await ersterEintrag(a)).toBe('2026-12-20');
  });
});

describe('Sicherung', () => {
  it('stellt alle Daten samt Foto exakt wieder her', async () => {
    await fuelle(a);
    const datei = JSON.stringify(await erstelleSicherung(a, JETZT));
    await spieleEin(b, leseSicherung(datei));
    expect(await b.workouts.toArray()).toEqual(await a.workouts.toArray());
    expect(await b.saetze.toArray()).toEqual(await a.saetze.toArray());
    expect(await b.laeufe.toArray()).toEqual(await a.laeufe.toArray());
    expect(await leseEinstellung(b, 'stangeKg')).toBe(15);
    expect(await leseEinstellung(b, 'letzteSicherung')).toBe(JETZT.toISOString());
    const foto = (await b.messwerte.get('m1'))!.foto!;
    expect(foto.type).toBe('image/jpeg');
    expect([...new Uint8Array(await foto.arrayBuffer())]).toEqual([0, 128, 255, 10]);
  });

  it('ersetzt vorhandene Daten vollständig', async () => {
    await fuelle(b);
    await spieleEin(b, leseSicherung(JSON.stringify(await erstelleSicherung(a, JETZT))));
    expect(await b.workouts.count()).toBe(0);
  });

  it('behält den alten Stand, wenn das Einspielen scheitert', async () => {
    await fuelle(a);
    const s = await erstelleSicherung(b, JETZT);
    s.daten.saetze = [{ id: 'x' }, { id: 'x' }];
    await expect(spieleEin(a, s)).rejects.toThrow();
    expect(await a.workouts.count()).toBe(1);
    expect(await a.saetze.count()).toBe(1);
  });

  it('lehnt falsche, beschädigte und neuere Dateien ab', async () => {
    await fuelle(a);
    const gut = await erstelleSicherung(a, JETZT);
    const kaputt = (f: (s: any) => void) => { const s = structuredClone(gut) as any; f(s); return JSON.stringify(s); };
    for (const inhalt of [
      '', 'Hallo', 'null', '{}', '[]',
      kaputt((s) => { s.schemaVersion = 99; }),
      kaputt((s) => { s.erstelltAm = 'gestern'; }),
      kaputt((s) => { delete s.daten.saetze; }),
      kaputt((s) => { delete s.daten.workouts[0].datum; }),
      kaputt((s) => { s.daten.laeufe[0].dauerSek = 'lang'; }),
      kaputt((s) => { s.daten.workouts.push(s.daten.workouts[0]); }),
    ]) expect(() => leseSicherung(inhalt)).toThrow(SicherungsFehler);
  });

  it('benennt die Datei nach dem Tag', () => {
    expect(dateiname(new Date(2026, 0, 5))).toBe('gym-sicherung-2026-01-05.json');
  });
});
