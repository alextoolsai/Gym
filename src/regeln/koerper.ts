import { SCHWELLEN } from './schwellen';

export const bmi = (kg: number, cm: number) => kg / (cm / 100) ** 2;
export const BMI_STUFEN = ['Untergewicht', 'Normalgewicht', 'Übergewicht', 'Adipositas Grad I', 'Adipositas Grad II', 'Adipositas Grad III'] as const;
/** Eingeordnet wird der gerundete Wert, damit Zahl und Stufe zusammenpassen. */
export const bmiStufe = (wert: number) => SCHWELLEN.bmi.filter((g) => Math.round(wert * 10) / 10 >= g).length;
/** 0 unauffällig, 1 erhöht, 2 deutlich erhöht. Die WHO zählt ab „größer als“. */
export const bauchStufe = (cm: number, geschlecht: 'm' | 'w') => SCHWELLEN.bauchCm[geschlecht].filter((g) => cm > g).length;

/** Plausible Bereiche für die Eingabe. */
export const KOERPERGRENZEN = { groesse: [120, 230], gewicht: [30, 250], bauch: [40, 200] } as const;
export const jahrGrenzen = (heute: string): [number, number] => [Number(heute.slice(0, 4)) - 100, Number(heute.slice(0, 4)) - 18];
/** Liest „82,5“. Leer oder außerhalb des Bereichs ergibt undefined. */
export function liesWert(text: string, [min, max]: readonly [number, number]): number | undefined {
  const t = text.trim().replace(',', '.');
  const n = /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
  return n >= min && n <= max ? n : undefined;
}
