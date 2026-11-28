/** Controles de tempo — usados pelas partidas locais, pela IA e pelo servidor online. */
export interface TimeControlOption {
  id: string;
  label: string;
  group: string;
  initialMs: number;
  incrementMs: number;
}

export const TIME_CONTROLS: TimeControlOption[] = [
  { id: 'none', label: 'Sem relógio', group: 'Livre', initialMs: 0, incrementMs: 0 },
  { id: '1+0', label: '1 min', group: 'Relâmpago', initialMs: 60_000, incrementMs: 0 },
  { id: '3+2', label: '3 + 2', group: 'Relâmpago', initialMs: 180_000, incrementMs: 2_000 },
  { id: '5+0', label: '5 min', group: 'Rápida', initialMs: 300_000, incrementMs: 0 },
  { id: '10+0', label: '10 min', group: 'Rápida', initialMs: 600_000, incrementMs: 0 },
  { id: '15+10', label: '15 + 10', group: 'Clássica', initialMs: 900_000, incrementMs: 10_000 },
];

export function getTimeControl(id: string): TimeControlOption {
  return TIME_CONTROLS.find((t) => t.id === id) ?? TIME_CONTROLS[0];
}
