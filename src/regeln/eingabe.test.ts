import { expect, it } from 'vitest';
import { alsZiffern, liesZahl, liesZeit, tippeZahl, tippeZeit, zeigeZeit, type Taste } from './eingabe';

const zahl = (s: string) => ([...s] as Taste[]).reduce(tippeZahl, '');
const zeit = (s: string) => ([...s] as Taste[]).reduce(tippeZeit, '');
it('nimmt Dezimalzahlen an', () => {
  expect([zahl('61,7'), zahl(',5'), zahl('007'), zahl('1234'), zahl('1,,234')]).toEqual(['61,7', '0,5', '7', '123', '1,23']);
  expect(liesZahl('61,7')).toBe(61.7);
  expect(liesZahl('')).toBe(0);
});
it('füllt Zeiten von rechts', () => {
  expect(['', '5', '5530', '10235'].map((z) => zeigeZeit(zeit(z)))).toEqual(['00:00', '00:05', '55:30', '1:02:35']);
  expect(liesZeit('5530')).toBe(3330);
  expect(liesZeit('10235')).toBe(3755);
  expect(zeit('00530')).toBe('530');
  expect(alsZiffern(3755)).toBe('10235');
});
