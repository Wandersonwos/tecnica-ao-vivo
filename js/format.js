const nf = (d) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const whole = nf(0), tenth = nf(1);
export function fmt(value, unit) {
  if (!Number.isFinite(value)) return '–';
  if (unit === 's') return `${tenth.format(value)} s`;
  if (unit === '%') return `${whole.format(value * 100)}%`;
  return `${whole.format(Math.round(value) || 0)}${unit}`;
}
