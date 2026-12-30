// Junta tudo: recebe pontos do corpo com o instante e devolve eventos.
// Não conhece câmera, tela nem voz, por isso roda igual nos testes.
import { measure, facing, median } from './geometry.js';
import { assess, pickSide } from './quality.js';
import { RepDetector } from './rep.js';
import { evaluateRep } from './checks.js';
import { HoldMonitor } from './postura.js';
import { assessFront, measureFront } from './frente.js';
import { assessLegs, measureLegs } from './pernas.js';
import { assessLying, measureLying } from './deitado.js';

const CALIBRATION_S = 0.6;   // tempo parado na posição inicial
const CALIBRATION_GAP_S = 0.3;
const LOST_RESET_S = 3;      // sem visão por este tempo: recalibra
const LOST_WARN_S = 1;       // avisa que não está vendo

/** Posição inicial em pé. Um exercício pode trazer a sua em `startPose` (com o aviso em `startReason`). */
const standingPose = (m) => m.kneeFlexion < 25 && m.trunk < 25 && m.trunk > -20 && m.hipFlexion < 35;

export class Session {
  /** options: { minVisibility, lengthTolerance, marginDeg, marginSec } (lidos a cada quadro) */
  constructor(exercise, limits, options) {
    Object.assign(this, { exercise, limits, options });
    this.detector = exercise.hold ? new HoldMonitor(exercise) : new RepDetector(exercise.reps, exercise.signal);
    this.reps = [];
    this.state = 'calibrando';
    this.base = null;
    this.side = null;
    this.window = [];
    this.frame = null;
    this.badSince = null;
    this.badReason = null;
    this.warned = false;
    this.reached = false;
  }

  /** landmarks: 33 pontos normalizados ou null. t em segundos. */
  push(t, landmarks, aspect) {
    const events = [];
    const front = this.exercise.view === 'frente', legs = this.exercise.view === 'pernas', lying = this.exercise.view === 'deitado';
    if (landmarks && !this.base && !front && !lying) this.side = pickSide(landmarks, { split: this.exercise.split, aspect, points: this.exercise.points });
    const q = front ? assessFront(landmarks, { ...this.options, aspect, base: this.base, points: this.exercise.points, rigid: this.exercise.rigid })
      : legs ? assessLegs(landmarks, { ...this.options, aspect, base: this.base, side: this.side, rest: this.exercise.legRest, rigid: this.exercise.rigid })
      : lying ? assessLying(landmarks, { ...this.options, aspect, base: this.base, points: this.exercise.points, low: this.exercise.low, rigid: this.exercise.rigid, visibility: this.exercise.visibility })
      : assess(landmarks, { ...this.options, side: this.side, aspect, base: this.base, split: this.exercise.split, required: this.exercise.points, rigid: this.exercise.rigid, stretch: this.exercise.stretch, visibility: this.exercise.visibility });
    let m = null;
    if (q.points && front) m = measureFront(q.points, q.other);
    else if (q.points && lying) m = measureLying(q.points, q.other);
    else if (q.points && legs) m = measureLegs(q.points, q.far, this.base?.dir ?? this.#facing(q.points), this.exercise.legRest);
    else if (q.points) {
      m = measure(q.points, this.base?.dir ?? this.#facing(q.points));
      const feet = Math.min(q.points.heel.v, q.points.toe.v) >= this.options.minVisibility;
      m.heelRise = feet && Number.isFinite(this.base?.foot) ? m.foot - this.base.foot : null;
      if (!feet) m.foot = null;
      if (q.points.wrist.v < this.options.minVisibility) Object.assign(m, { elbowFlexion: null, reach: null, lift: null });
    }
    this.frame = { ok: q.ok, reason: q.reason, hidden: q.hidden, points: q.points ?? null, other: q.other ?? null, far: q.far ?? null, view: this.exercise.view ?? null, m };

    if (this.state === 'calibrando') this.#calibrate(t, q, m, events);
    else this.#track(t, q.ok ? m : null, events);
    this.#watchVisibility(t, events);
    return events;
  }

  #calibrate(t, q, m, events) {
    // O modelo perde a pessoa em quadros soltos, sobretudo deitada: uma falha curta não recomeça a contagem.
    if (!q.ok && this.window.length && t - this.window.at(-1).t < CALIBRATION_GAP_S) return;
    if (!q.ok || !(this.exercise.startPose ?? standingPose)(m)) {
      this.window = [];
      if (q.ok) this.frame = { ...this.frame, ok: false, reason: this.exercise.startReason ?? 'fiqueEmPe' };
      return;
    }
    this.window.push({ t, m, len: q.len, hip: q.points.hip, wrist: q.points.wrist, elbow: q.points.elbow, dir: this.#facing(q.points), side: this.side });
    const span = (name) => Math.max(...['x', 'y'].map((k) => {
      const v = this.window.map((w) => w[name][k]);
      return Math.max(...v) - Math.min(...v);
    }));
    // Se o exercício mede o braço, a mão também tem de estar parada.
    // O modelo treme mais no braço (sobretudo deitado), por isso ele tem mais folga: 25% do tronco, contra 15%.
    const arm = ['wrist', 'elbow'].filter((n) => this.exercise.points?.includes(n)).map(span);
    const travel = Math.max(span('hip'), ...arm.map((v) => v * 0.6));
    const last = this.window[0];
    if (travel > 0.15 * q.len.trunk || last.side !== this.side || last.dir !== this.#facing(q.points)) {
      this.window = [];
      return;
    }
    if (t - last.t < CALIBRATION_S || this.window.length < 5) return;
    const med = (f) => median(this.window.map(f));
    this.base = {
      dir: last.dir,
      foot: med((w) => w.m.foot),
      signal: this.exercise.hold ? null : med((w) => this.exercise.signal(w.m)),
      len: Object.fromEntries(Object.keys(q.len).map((k) => [k, med((w) => w.len[k])])),
    };
    this.window = [];
    this.detector.reset(this.base);
    this.state = 'ativo';
    events.push({ type: 'pronto' });
  }

  #track(t, m, events) {
    if (this.exercise.hold) {
      const { marginDeg: deg, marginSec: sec } = this.options;
      events.push(...this.detector.push(t, m, this.limits, { deg, sec }));
      return;
    }
    const rep = this.detector.push(t, m);
    if (rep && this.#counts(rep)) this.#record(rep, events);
    if (!this.detector.moving) this.reached = false;
    else if (m && !this.reached && this.exercise.progress(m, this.limits) >= 1) {
      this.reached = true;
      events.push({ type: 'amplitude' });
    }
    if (rep?.topIncomplete) this.reached = false;
  }

  #facing(points) { return (this.exercise.facing ?? facing)(points); }

  /** Um exercício pode recusar movimentos parecidos que não são repetição, como pegar a carga no chão. */
  #counts(rep) { return this.exercise.counts?.(rep) ?? true; }

  #record(rep, events) {
    const { marginDeg, marginSec } = this.options;
    const result = evaluateRep(rep, this.exercise, this.limits, { deg: marginDeg, sec: marginSec });
    const entry = {
      number: this.reps.length + 1, ...result,
      tempo: { descent: rep.descent, pause: rep.pause, ascent: rep.ascent, total: rep.total },
    };
    this.reps.push(entry);
    events.push({ type: 'repeticao', rep: entry });
  }

  #watchVisibility(t, events) {
    if (this.frame.ok) {
      if (this.warned) events.push({ type: 'visaoVoltou' });
      this.badSince = null; this.warned = false;
      return;
    }
    this.badSince ??= t;
    const lost = t - this.badSince;
    if (lost >= LOST_WARN_S && (!this.warned || this.badReason !== this.frame.reason)) {
      this.warned = true;
      this.badReason = this.frame.reason;
      events.push({ type: 'semVisao', reason: this.frame.reason, hidden: this.frame.hidden });
    }
    if (this.state === 'ativo' && lost >= LOST_RESET_S) {
      const rep = this.detector.flush();
      if (rep && this.#counts(rep)) this.#record(rep, events);
      this.state = 'calibrando';
      this.base = null;
      this.window = [];
      this.detector.reset(null);
      events.push({ type: 'recalibrar' });
    }
  }

  get phase() { return this.state === 'calibrando' ? 'calibrando' : this.detector.phase; }
  /** Segundos de postura vistos, só nos exercícios parados. */
  get hold() { return this.exercise.hold ? this.detector.summary : null; }
  removeLast() { return this.reps.pop(); }
}
