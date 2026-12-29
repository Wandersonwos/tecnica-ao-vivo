// Treinos importados por link. O conteúdo vai depois do # do endereço, parte que o navegador não envia ao servidor.
// Formato: { v:1, p:perfil, x:[nomes na máquina], w:[[treino, [[x, cadaLado, [[séries, 'r'|'s', quantidade, descanso]]]]]], d:[[AAAA-MM-DD, w]] }

const b64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

const MAX_LINK = 20000, MAX_JSON = 200000;
const text = (s) => typeof s === 'string' && s.trim().length > 0 && s.length <= 80;
const int = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;

/** O link pode vir de qualquer lugar: só passa o que tem exatamente este formato. */
export function validate(o) {
  const ok = o?.v === 1 && text(o.p)
    && Array.isArray(o.x) && o.x.length <= 200 && o.x.every(text)
    && Array.isArray(o.w) && int(o.w.length, 1, 60) && o.w.every((w) => Array.isArray(w) && text(w[0])
      && Array.isArray(w[1]) && int(w[1].length, 1, 60) && w[1].every((i) => Array.isArray(i)
        && int(i[0], 0, o.x.length - 1) && int(i[1], 0, 1)
        && Array.isArray(i[2]) && int(i[2].length, 1, 20) && i[2].every((g) => Array.isArray(g)
          && int(g[0], 1, 20) && (g[1] === 'r' || g[1] === 's') && int(g[2], 1, 3600) && int(g[3], 0, 900))))
    && Array.isArray(o.d) && o.d.length <= 400
    && o.d.every((d) => Array.isArray(d) && /^\d{4}-\d\d-\d\d$/.test(d[0]) && int(d[1], 0, o.w.length - 1));
  if (!ok) throw new Error('formato inválido');
  return o;
}

export const encode = async (o) =>
  b64(await through(new TextEncoder().encode(JSON.stringify(validate(o))), new CompressionStream('deflate-raw')));

/** Aceita o link inteiro ou só o código. */
export async function decode(link) {
  const code = link.trim().replace(/^.*#t=/s, '');
  if (!code || code.length > MAX_LINK || !/^[\w-]+$/.test(code)) throw new Error('link inválido');
  const bytes = await through(unb64(code), new DecompressionStream('deflate-raw'));
  if (bytes.length > MAX_JSON) throw new Error('grande demais');
  return validate(JSON.parse(new TextDecoder().decode(bytes)));
}

export const clean = (name) => name.replace(/\s+/g, ' ').trim();

/** Itens de um treino, com nomes no lugar dos índices. */
export const itemsOf = (data, w) => data.w[w][1].map(([x, each, groups]) => ({ machine: clean(data.x[x]), each: !!each, groups }));

/** O treino do dia ou, se não houver, o próximo. */
export function pick(data, today) {
  const next = data.d.filter(([d]) => d >= today).sort(([a], [b]) => a.localeCompare(b))[0];
  return next ? { date: next[0], w: next[1], today: next[0] === today } : null;
}

/** Uma entrada por série (e por lado), na ordem da máquina. `item` aponta para a posição original na lista. */
export function stepsOf(items, order = items.map((_, i) => i)) {
  return order.flatMap((item) => {
    const { machine, each, groups } = items[item];
    const total = groups.reduce((n, [sets]) => n + sets, 0);
    let set = 0;
    return groups.flatMap(([sets, kind, amount, rest]) => Array.from({ length: sets }, () => {
      set++;
      return (each ? [1, 2] : [0]).map((side) => ({
        item, machine, set, total, side, rest, reps: kind === 'r' ? amount : null, secs: kind === 's' ? amount : null,
      }));
    }).flat());
  });
}
