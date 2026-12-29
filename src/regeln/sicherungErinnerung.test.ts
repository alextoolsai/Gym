import { describe, expect, it } from 'vitest';
import { sicherungFaellig } from './sicherungErinnerung';

const jetzt = new Date('2026-12-29T12:00:00Z');
describe('Erinnerung an die Sicherung', () => {
  it('schweigt ohne Trainingsdaten', () => expect(sicherungFaellig({ jetzt })).toBe(false));
  it('schweigt in der ersten Woche', () => expect(sicherungFaellig({ ersterEintrag: '2026-12-25', jetzt })).toBe(false));
  it('meldet sich nach einer Woche ohne Sicherung', () => expect(sicherungFaellig({ ersterEintrag: '2026-12-22', jetzt })).toBe(true));
  it('zählt ab der letzten Sicherung', () => {
    expect(sicherungFaellig({ ersterEintrag: '2026-10-01', letzteSicherung: '2026-12-23T12:00:00Z', jetzt })).toBe(false);
    expect(sicherungFaellig({ ersterEintrag: '2026-10-01', letzteSicherung: '2026-12-22T12:00:00Z', jetzt })).toBe(true);
  });
});
