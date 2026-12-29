// Blocos para montar os critérios de um exercício.
// status: 'ok' | 'atencao' (passou do limite, mas dentro da margem de erro da câmera)
//         | 'corrigir' | 'na' (não avaliado)

const NA = { status: 'na', value: null };

export function atMost(value, limit, margin) {
  if (!Number.isFinite(value)) return NA;
  return { value, limit, status: value <= limit ? 'ok' : value <= limit + margin ? 'atencao' : 'corrigir' };
}

export function atLeast(value, limit, margin) {
  if (!Number.isFinite(value)) return NA;
  return { value, limit, status: value >= limit ? 'ok' : value >= limit - margin ? 'atencao' : 'corrigir' };
}

/** Avalia a repetição. Nunca devolve 'boa' se algum critério obrigatório não foi visto. */
export function evaluateRep(rep, exercise, limits, margins) {
  const problem = rep.visibilityProblem();
  if (problem) {
    return {
      verdict: 'naoAvaliada', problem, cue: null,
      checks: exercise.checks.map((c) => ({ id: c.id, label: c.label, unit: c.unit, ...NA })),
    };
  }
  const checks = exercise.checks.map((c) => {
    const r = c.evaluate(rep, limits, margins);
    return { id: c.id, label: c.label, unit: c.unit, optional: !!c.optional, cue: r.cue ?? c.cue, ...r };
  });
  const has = (s) => checks.some((c) => c.status === s);
  const missing = checks.find((c) => c.status === 'na' && !c.optional);
  const firstFail = checks.find((c) => c.status === 'corrigir'); // a ordem no módulo é a prioridade
  const verdict = firstFail ? 'corrigir' : missing ? 'naoAvaliada' : has('atencao') ? 'atencao' : 'boa';
  return { verdict, problem: missing && !firstFail ? `não vi: ${missing.label.toLowerCase()}` : null, cue: firstFail?.cue ?? null, checks };
}

/** Critérios de ritmo, iguais para os exercícios com barra. */
export const tempoLimits = {
  descidaMin: {
    label: 'Descida: tempo mínimo', unit: 's', default: 1.2, min: 0.4, max: 4, step: 0.1,
    why: 'Descida controlada. O valor exato é uma escolha deste app; a literatura pede controle, não um número único.',
  },
  totalMax: {
    label: 'Repetição: tempo máximo', unit: 's', default: 8, min: 3, max: 15, step: 0.5,
    why: 'Resultados de hipertrofia são parecidos entre 0,5 e 8 s por repetição (Schoenfeld, 2015).',
  },
};
export const tempoCheck = {
  id: 'ritmo', label: 'Ritmo', unit: 's',
  evaluate(rep, L, M) {
    const slow = atMost(rep.total, L.totalMax, M.sec);
    if (slow.status === 'corrigir') return { ...slow, cue: 'Repetição muito lenta.' };
    return { ...atLeast(rep.descent, L.descidaMin, M.sec), cue: 'Desça mais devagar.' };
  },
};
