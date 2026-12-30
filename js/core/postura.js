// Exercícios parados: em vez de contar repetições, vigia a postura enquanto o tempo corre.
// Um módulo assim traz `hold: { inPose(m) }` no lugar de `signal`, `reps` e `progress`, e os `checks` recebem as medidas do instante.
import { median } from './geometry.js';

const SMOOTH_S = 0.7;   // mediana deste tempo: um quadro errado não vira correção
const FAULT_S = 1.5;    // só corrige o que se mantém
const BACK_S = 1;       // e só elogia depois de corrigido por este tempo
const REPEAT_S = 8;     // repete a correção se nada mudar
const MAX_GAP_S = 0.3;  // buraco maior que isto entre quadros não conta como visto

/** Ocupa o lugar do RepDetector na Session. */
export class HoldMonitor {
  constructor(exercise) {
    this.exercise = exercise;
    this.good = this.fix = this.out = 0; // segundos vistos: boa postura (ou no limite), a corrigir, fora da posição
    this.cues = {};
    this.checks = [];
    this.reset();
  }

  get phase() { return 'segurando'; }
  get moving() { return false; }
  flush() { return null; }
  /** Depois de perder a pessoa de vista: os segundos já vistos ficam. */
  reset() { this.window = []; this.last = null; this.state = null; this.since = null; this.told = null; this.toldAt = -Infinity; }

  /** Segundos vistos e a correção que durou mais. O que não foi visto não entra em nenhuma conta. */
  get summary() {
    const cue = Object.entries(this.cues).filter(([, s]) => s >= FAULT_S).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    return { good: this.good, fix: this.fix, out: this.out, cue };
  }

  push(t, m, limits, margins) {
    if (!m) return [];
    const gap = this.last === null || t - this.last > MAX_GAP_S;
    if (gap) { this.window = []; this.state = null; }
    const dt = gap ? 0 : t - this.last;
    this.last = t;
    this.window.push({ t, m });
    while (t - this.window[0].t > SMOOTH_S) this.window.shift();
    const mid = Object.fromEntries(Object.keys(m).map((k) => [k, median(this.window.map((w) => w.m[k]))]));

    let state, cue = null;
    if (!this.exercise.hold.inPose(mid)) { state = 'fora'; cue = 'Volte à posição.'; this.checks = []; this.out += dt; } else {
      this.checks = this.exercise.checks.map((c) => {
        const r = c.evaluate(mid, limits, margins);
        return { id: c.id, label: c.label, unit: c.unit, cue: r.cue ?? c.cue, ...r };
      });
      const bad = this.checks.find((c) => c.status === 'corrigir'); // a ordem no módulo é a prioridade
      const blind = this.checks.some((c) => c.status === 'na');
      state = bad ? 'corrigir' : blind ? 'na' : this.checks.some((c) => c.status === 'atencao') ? 'atencao' : 'boa';
      if (bad) { cue = bad.cue; this.fix += dt; this.cues[cue] = (this.cues[cue] ?? 0) + dt; } else if (!blind) this.good += dt;
    }

    const kind = cue ?? (state === 'na' ? 'na' : 'boa');
    if (kind !== this.state) { this.state = kind; this.since = t; }
    const held = t - this.since;
    if (cue && held >= FAULT_S && (this.told !== cue || t - this.toldAt >= REPEAT_S)) {
      this.told = cue; this.toldAt = t;
      return [{ type: 'postura', status: 'corrigir', cue, checks: this.checks }];
    }
    if (kind === 'boa' && this.told && held >= BACK_S) {
      this.told = null; this.toldAt = -Infinity;
      return [{ type: 'postura', status: 'boa', cue: null, checks: this.checks }];
    }
    return [];
  }
}
