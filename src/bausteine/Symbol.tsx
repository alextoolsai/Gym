const PFADE = {
  heute: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17M12 7.5V12l3 2',
  plan: 'M7.5 5h9A3.5 3.5 0 0 1 20 8.5v8a3.5 3.5 0 0 1-3.5 3.5h-9A3.5 3.5 0 0 1 4 16.500v-8A3.500 3.500 0 0 1 7.500 5M4 10h16M9 3v4M15 3v4',
  uebungen: 'M8 12h8M5.5 8v8M8 6v12M16 6v12M18.500 8v8',
  analyse: 'M4 18l5-6 4 3 7-9M15 6h5v5',
  mehr: 'M5.500 12h.01M12 12h.01M18.500 12h.01',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  haken: 'M5 13l4.500 4.500L19 7',
  achtung: 'M12 7.500v5.500M12 16.500h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18',
} as const;
export type SymbolName = keyof typeof PFADE;

export function Symbol({ name }: { name: SymbolName }) {
  return (
    <svg className="symbol" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === 'mehr' ? 3 : 2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PFADE[name]} />
    </svg>
  );
}
