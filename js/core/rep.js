// Deteção de repetições a partir de um único sinal que cresce na descida
// (flexão do joelho no agachamento, flexão do quadril no terra romeno).
import { median } from './geometry.js';

const BOTTOM_WINDOW = 0.12, START_WINDOW = 0.3, REST_WINDOW = 0.2;

/** Uma repetição concluída, com as consultas usadas pelos módulos de exercício. */
export class Rep {
  constructor(samples, { base, topIncomplete, before = [] }) {
    this.samples = samples;
    this.before = before;
    this.good = samples.filter((s) => s.m);
    this.base = base;
    this.topIncomplete = topIncomplete;
    this.start = samples[0].t;
    this.end = samples.at(-1).t;
    const peak = this.good.reduce((a, b) => (b.s > a.s ? b : a));
    this.peak = peak.s;
    this.bottomTime = peak.t;
    const near = this.good.filter((s) => s.s >= peak.s - 0.06 * (peak.s - base.signal));
    this.descent = near[0].t - this.start;
    this.pause = near.at(-1).t - near[0].t;
    this.ascent = this.end - near.at(-1).t;
    this.total = this.end - this.start;
    this.bottomStart = near[0].t;
    this.bottomEnd = near.at(-1).t;
  }

  /** Mediana da medida em volta do ponto mais baixo. null se não foi vista. */
  atBottom(key) {
    return median(this.good.filter((s) => Math.abs(s.t - this.bottomTime) <= BOTTOM_WINDOW).map((s) => s.m[key]));
  }

  /** Mediana da medida no começo da descida. null se não foi vista. */
  atStart(key) {
    return median(this.good.filter((s) => s.t <= this.start + START_WINDOW).map((s) => s.m[key]));
  }

  /**
   * Mediana da medida na posição inicial, antes de sair dela. Para os braços, que são rápidos:
   * `atStart` já inclui parte do movimento. null se não foi vista.
   */
  atRest(key) {
    return median([...this.before, this.good[0]].filter((s) => s.m && s.t >= this.start - REST_WINDOW).map((s) => s.m[key]));
  }

  /**
   * Quanto o calcanhar subiu, em graus. O ângulo do pé sozinho engana: os pontos do pé são próximos e
   * oscilam. Quando o calcanhar sobe de verdade, o tornozelo sobe junto. Sem isso, devolve null (não avaliado).
   */
  heelRise(limit) {
    const rise = this.atBottom('foot') - this.atStart('foot');
    if (this.atBottom('foot') === null || this.atStart('foot') === null) return null;
    if (rise <= limit) return rise;
    const lift = (this.atStart('ankleY') - this.atBottom('ankleY')) / this.base.len.shank;
    // Girando sobre a ponta do pé, o tornozelo sobe cerca de 0,34 canela × sen(ângulo). Basta metade disso.
    return lift >= 0.5 * 0.34 * Math.sin((rise * Math.PI) / 180) ? rise : null;
  }

  /**
   * Extremo desde o fim da repetição anterior até o ponto máximo desta (ver `keep`), para movimentos em duas partes.
   * null se esse trecho não foi bem visto.
   */
  untilPeak(key, pick) {
    const all = [...this.before, ...this.samples].filter((s) => s.t <= this.bottomTime);
    const good = all.filter((s) => s.m);
    return good.length < 0.8 * all.length ? null : this.extreme(key, pick, -Infinity, Infinity, good);
  }

  /** Extremo com mediana de 3, para um quadro ruidoso não virar defeito. */
  extreme(key, pick = Math.max, from = -Infinity, to = Infinity, samples = this.good) {
    const v = samples.filter((s) => s.t >= from && s.t <= to).map((s) => s.m[key]).filter(Number.isFinite);
    if (!v.length) return null;
    if (v.length < 3) return median(v);
    let out = null;
    for (let i = 1; i < v.length - 1; i++) {
      const m = median([v[i - 1], v[i], v[i + 1]]);
      out = out === null ? m : pick(out, m);
    }
    return out;
  }
  max(key, from, to) { return this.extreme(key, Math.max, from, to); }
  min(key, from, to) { return this.extreme(key, Math.min, from, to); }

  /** A repetição foi bem vista? Devolve null se sim, ou o motivo. */
  visibilityProblem() {
    if (this.good.length < 8 || this.good.length / this.total < 6) {
      return this.good.length / this.samples.length < 0.8 ? 'perdi o corpo de vista' : 'poucas imagens por segundo';
    }
    if (this.good.length / this.samples.length < 0.8) return 'corpo mal visto em parte do movimento';
    let gap = 0;
    for (let i = 1; i < this.good.length; i++) gap = Math.max(gap, this.good[i].t - this.good[i - 1].t);
    if (gap > 0.4) return 'perdi o corpo de vista por um momento';
    // Um quadro ruim isolado no fundo é ruído; vários significam que o fundo não foi visto.
    const bottom = this.samples.filter((s) => s.t >= this.bottomStart - 0.1 && s.t <= this.bottomEnd + 0.1);
    if (bottom.filter((s) => !s.m).length > 0.25 * bottom.length) return 'não vi bem o ponto mais baixo';
    return null;
  }
}

/**
 * config: { start, end, minRange } em graus acima da posição em pé; `keep`: segundos guardados antes da repetição.
 * push(t, m) com m = null quando o quadro não é confiável.
 */
export class RepDetector {
  constructor(config, signalOf) {
    this.config = config;
    this.signalOf = signalOf;
    this.reset(null);
  }

  reset(base) {
    this.base = base;
    this.phase = 'topo';
    this.samples = [];
    this.recent = [];
    this.peak = -Infinity;
    this.valley = Infinity;
  }

  get moving() { return this.phase !== 'topo'; }

  /** Fecha uma repetição interrompida por perda de visão. */
  flush() {
    const deep = this.moving && this.peak - this.base.signal >= this.config.minRange;
    return deep ? this.#finish(false) : null;
  }

  #finish(topIncomplete, samples = this.samples) {
    // A descida começa na última amostra a menos de 5° do ponto mais alto antes dela.
    const peakAt = samples.reduce((best, s, i) => (s.m && s.s > (samples[best].s ?? -Infinity) ? i : best), 0);
    const top = Math.min(...samples.slice(0, peakAt + 1).filter((s) => s.m).map((s) => s.s));
    let first = 0;
    for (let i = 0; i < peakAt; i++) if (samples[i].m && samples[i].s <= top + 5) first = i;
    return new Rep(samples.slice(first), { base: this.base, topIncomplete, before: samples.slice(0, first) });
  }

  push(t, m) {
    if (!m) { this.samples.push({ t, m: null }); this.#trim(t); return null; }
    this.recent.push(this.signalOf(m));
    if (this.recent.length > 3) this.recent.shift();
    const s = median(this.recent);
    this.samples.push({ t, m, s });
    const { start, end, minRange } = this.config;
    const base = this.base.signal;
    let done = null;

    if (this.phase === 'topo') {
      if (s > base + start) { this.phase = 'descida'; this.peak = s; } else this.#trim(t);
    } else if (this.phase === 'descida') {
      this.peak = Math.max(this.peak, s);
      if (s < this.peak - 8) { this.phase = 'subida'; this.valley = s; this.valleyAt = this.samples.length - 1; }
    }
    if (this.phase === 'subida') {
      if (s < this.valley) { this.valley = s; this.valleyAt = this.samples.length - 1; }
      if (s <= base + end) {
        if (this.peak - base >= minRange) done = this.#finish(false);
        this.#restart([this.samples.at(-1)], 'topo');
      } else if (s > this.valley + 15) {
        const roseEnough = this.valley - base < 0.5 * (this.peak - base);
        if (roseEnough && this.peak - base >= minRange) {
          // Desceu de novo sem chegar em cima: conta, mas sem extensão completa.
          const cut = this.valleyAt + 1;
          done = this.#finish(true, this.samples.slice(0, cut));
          this.#restart(this.samples.slice(cut - 1), 'descida', s);
        } else this.phase = 'descida';
      }
    }
    return done;
  }

  #restart(samples, phase, peak = -Infinity) {
    this.samples = samples;
    this.phase = phase;
    this.peak = peak;
    this.valley = Infinity;
  }

  #trim(t) {
    if (this.phase === 'topo') while (this.samples.length && t - this.samples[0].t > (this.config.keep ?? 1.5)) this.samples.shift();
  }
}
