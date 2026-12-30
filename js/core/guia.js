// Conduz o treino inteiro sem ninguém tocar no celular: série, descanso, próximo exercício.
// Não conhece tela, voz nem câmera, por isso roda igual nos testes.
import { sidePoints, angleAt } from './geometry.js';

const ANNOUNCE_S = 4;    // tempo para ouvir o nome do exercício antes de começar a medir
const PREPARE_S = 6;     // exercícios por tempo sem avaliação: folga para se posicionar
const BLIND_START_S = 20; // por tempo, com avaliação: se não vir a pessoa, o relógio começa assim mesmo
const IDLE_S = 20;       // parado depois de já ter repetições: a série acabou
const OVERHEAD_HOLD_S = 4; // de lado, erguer a carga com o outro braço escondido parece o sinal
const RESTING_HOLD_S = 10; // braços no alto entre as repetições (supino, puxadas): pode demorar mais
const HOLD_S = 1.5;      // braço levantado

/** Um braço esticado para cima, com o outro embaixo, por um instante: "terminei, próximo". */
export class ArmSignal {
  constructor() { this.since = null; this.seen = null; this.armed = true; }
  push(t, landmarks, aspect, hold = HOLD_S) {
    if (!landmarks) return false;
    const arm = (side) => {
      const p = sidePoints(landmarks, side, aspect);
      if (Math.min(p.shoulder.v, p.elbow.v, p.wrist.v) < 0.6) return 'oculto';
      const up = p.elbow.y < p.shoulder.y && p.wrist.y < p.elbow.y && p.wrist.y < p.ear.y && angleAt(p.shoulder, p.elbow, p.wrist) > 145;
      return up ? 'cima' : p.wrist.y > p.shoulder.y ? 'baixo' : 'meio';
    };
    const arms = [arm('left'), arm('right')];
    const up = arms.filter((a) => a === 'cima').length === 1 && !arms.includes('meio');
    if (!up) {
      if (this.seen === null || t - this.seen > 0.3) { this.since = null; this.armed = true; }
      return false;
    }
    this.seen = t;
    this.since ??= t;
    if (!this.armed || t - this.since < hold) return false;
    this.armed = false; // só vale de novo depois de baixar o braço
    return true;
  }
}

/**
 * phase: 'anuncio' → 'camera' | 'preparo' → 'tempo' | 'espera' → 'descanso' → … → 'fim'
 * sessionFor(step) devolve uma Session, ou null se o exercício ainda não é avaliado (ou se é parado e a série é por repetições).
 */
export class Guide {
  constructor(steps, sessionFor) {
    Object.assign(this, { steps, sessionFor, index: 0, phase: 'inicio', session: null, results: [] });
    this.arm = new ArmSignal();
  }

  get step() { return this.steps[this.index] ?? null; }
  get next() { return this.steps[this.index + 1] ?? null; }
  /** Sessão que está medindo agora; no anúncio e no descanso não há nenhuma. */
  get active() { return this.phase === 'camera' || this.phase === 'tempo' ? this.session : null; }
  /** Segundos que faltam na contagem em curso, ou null. */
  left(t) { return this.endsAt == null ? null : Math.max(0, Math.ceil(this.endsAt - t)); }

  push(t, landmarks, aspect) {
    this.t = t;
    const events = [];
    if (this.phase === 'fim') return events;
    if (this.phase === 'inicio') { this.#enter(t, events); return events; }
    const signal = this.arm.push(t, landmarks, aspect, { carga: OVERHEAD_HOLD_S, descanso: RESTING_HOLD_S }[this.session?.exercise?.overhead] ?? HOLD_S);

    if (this.phase === 'descanso') {
      if (t >= this.endsAt || signal) { this.index++; this.#enter(t, events); }
      return events;
    }
    if (this.phase === 'anuncio') {
      if (t - this.since < ANNOUNCE_S) return events;
      this.phase = this.session ? 'camera' : this.step.secs ? 'preparo' : 'espera';
      this.since = t;
      if (this.phase === 'espera') events.push({ type: 'esperaSinal' });
    }
    if (this.phase === 'preparo') {
      if (t - this.since >= PREPARE_S) this.#clock(t, events);
      return events;
    }
    if (this.session) this.#measure(t, landmarks, aspect, events);

    // Por tempo, o braço para cima pode fazer parte do exercício (alongamentos): só o relógio manda.
    if (this.step.secs) { if (this.endsAt != null && t >= this.endsAt) this.#complete(t, events); }
    else if (signal || this.#setDone(t)) this.#complete(t, events, signal ? t : this.lastRep ?? t);
    return events;
  }

  /** Botão "Próximo": encerra a série ou o descanso. */
  skip() {
    const events = [];
    if (this.phase === 'fim' || this.phase === 'inicio') return events;
    if (this.phase === 'descanso') { this.index++; this.#enter(this.t, events); } else this.#complete(this.t, events);
    return events;
  }

  #enter(t, events) {
    this.phase = 'anuncio';
    this.since = t;
    this.endsAt = null;
    this.lastRep = null;
    this.session = this.sessionFor(this.step);
    events.push({ type: 'agora', step: this.step });
  }

  #clock(t, events) {
    this.phase = 'tempo';
    this.endsAt = t + this.step.secs;
    events.push({ type: 'valendo' });
  }

  #measure(t, landmarks, aspect, events) {
    const seen = this.session.push(t, landmarks, aspect);
    if (seen.some((e) => e.type === 'repeticao')) this.lastRep = t;
    events.push(...seen);
    if (this.phase === 'camera' && this.step.secs
      && (seen.some((e) => e.type === 'pronto') || t - this.since > BLIND_START_S)) this.#clock(t, events);
  }

  #setDone(t) {
    const n = this.session?.reps.length ?? 0;
    return n >= this.step.reps * (this.session?.exercise?.perCount ?? 1) || (n > 0 && this.session.phase !== 'descida' && t - this.lastRep > IDLE_S);
  }

  #complete(t, events, restFrom = t) {
    const { step, session } = this;
    // Pode faltar uma repetição que ficou a meio quando o tempo acabou: não é inventada.
    const hold = session?.hold ?? null;
    this.results.push({ step, reps: session?.reps ?? null, hold });
    events.push({ type: 'serie', step, reps: session?.reps ?? null, hold });
    this.session = null;
    if (!this.next) { this.phase = 'fim'; this.endsAt = null; events.push({ type: 'fim' }); return; }
    this.phase = 'descanso';
    this.endsAt = restFrom + step.rest;
    events.push({ type: 'descanso', seconds: this.left(t), next: this.next });
  }
}
